import { A2uiSurface, type ReactCatalogComponent } from "@a2ui/react";
import {
  type ActionListener,
  type Catalog,
  MessageProcessor,
  type ProcessableMessage,
} from "@a2ui/web_core";
import { basicCatalog } from "@a2ui/web_core/catalogs/basic/v1";
import { AgentToRendererMessageSchema } from "@a2ui/web_core/v1_0";
import { defineBlock, implementBlock } from "@cuikit/core";
import { approval } from "@cuikit/registry/approval";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { createCatalog } from "./index.js";

const CATALOG_ID = "https://example.com/catalogs/chat/v1.json";
const APPROVAL_DESCRIPTION =
  "Asks the user to approve or decline one action before the agent takes it. When to use: The agent is about to take an action that needs the user's consent. When not to use: For a question with more than two answers, use a choice question instead. Emits `approve` or `decline`.";
const surfaceId = "chat";
const cui = createCatalog([approval], { catalogId: CATALOG_ID });

const approvalComponent = (props: Record<string, unknown> = {}) => ({
  id: "root",
  component: "Approval",
  title: "Deploy to production?",
  description: "This replaces the running version.",
  status: "pending",
  ...props,
});

const updateComponents = (
  ...components: { id: string; component: string; [prop: string]: unknown }[]
) => ({ version: "1.0", updateComponents: { surfaceId, components } }) satisfies ProcessableMessage;

const updateDataModel = (value: Record<string, unknown>) =>
  ({
    version: "1.0",
    updateDataModel: { surfaceId, path: "/", value },
  }) satisfies ProcessableMessage;

function openSurface(
  messages: ProcessableMessage[],
  catalog: Catalog<ReactCatalogComponent> = cui.catalog,
) {
  const onAction = vi.fn<ActionListener>();
  const processor = new MessageProcessor<ReactCatalogComponent>([catalog], onAction);
  processor.processMessages([
    { version: "1.0", createSurface: { surfaceId, catalogId: catalog.id } },
    ...messages,
  ]);
  const surface = processor.getSurface(surfaceId);
  if (surface === undefined) {
    throw new Error("The surface was not created.");
  }
  render(<A2uiSurface surface={surface} />);
  return { onAction, processor };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("a pending approval", () => {
  it("shows the title, the description, and both buttons", () => {
    openSurface([updateComponents(approvalComponent()), updateDataModel({})]);

    expect(screen.getByRole("heading").textContent).toBe("Deploy to production?");
    expect(screen.getByText("This replaces the running version.")).toBeDefined();
    expect(screen.getByRole("button", { name: "Approve" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Decline" })).toBeDefined();
  });

  it("uses the button labels from the message", () => {
    openSurface([
      updateComponents(approvalComponent({ approveLabel: "Deploy", declineLabel: "Not now" })),
    ]);

    expect(screen.getByRole("button", { name: "Deploy" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Not now" })).toBeDefined();
  });

  it.each([
    { button: "Approve", event: "approve" },
    { button: "Decline", event: "decline" },
  ])("sends $event with the component id once", async ({ button, event }) => {
    const { onAction } = openSurface([updateComponents(approvalComponent())]);

    await userEvent.click(screen.getByRole("button", { name: button }));

    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onAction).toHaveBeenCalledWith(
      expect.objectContaining({ name: event, sourceComponentId: "root", surfaceId }),
    );
  });
});

describe("a title and a description bound to the data model", () => {
  const bound = updateComponents(
    approvalComponent({ title: { "@path": "/title" }, description: { "@path": "/description" } }),
  );

  it("show the values and follow their changes", () => {
    const { processor } = openSurface([
      bound,
      updateDataModel({ title: "Delete the branch?", description: "It is already merged." }),
    ]);

    expect(screen.getByRole("heading").textContent).toBe("Delete the branch?");
    expect(screen.getByText("It is already merged.")).toBeDefined();

    act(() => processor.processMessages([updateDataModel({ title: "Delete the tag?" })]));

    expect(screen.getByRole("heading").textContent).toBe("Delete the tag?");
    expect(screen.queryByText("It is already merged.")).toBeNull();
  });

  it("show a placeholder without buttons until the title arrives", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { processor } = openSurface([bound]);

    expect(screen.getByLabelText("Loading").getAttribute("aria-busy")).toBe("true");
    expect(screen.queryByRole("button")).toBeNull();
    expect(warn).not.toHaveBeenCalled();

    act(() => processor.processMessages([updateDataModel({ title: "Go?", description: null })]));

    expect(screen.getByRole("heading").textContent).toBe("Go?");
    expect(screen.getByRole("button", { name: "Approve" })).toBeDefined();
  });
});

describe.each(["answered", "declined", "expired"])("an approval that is %s", (status) => {
  it.each(["Approve", "Decline"])("disables %s and sends nothing", async (name) => {
    const { onAction } = openSurface([updateComponents(approvalComponent({ status }))]);
    const button = screen.getByRole("button", { name });

    await userEvent.click(button);

    expect(button.matches(":disabled")).toBe(true);
    expect(onAction).not.toHaveBeenCalled();
  });
});

describe("a message with invalid props", () => {
  it.each([
    { problem: "an unknown status", props: { status: "huge" }, path: "status" },
    { problem: "no title", props: { title: undefined }, path: "title" },
    { problem: "a bound status", props: { status: { "@path": "/status" } }, path: "status" },
  ])("fails validation for $problem", ({ props, path }) => {
    expect(() => openSurface([updateComponents(approvalComponent(props))])).toThrow(path);
  });
});

describe("the catalog document after a render", () => {
  it("still carries the definition of the approval", () => {
    const { catalog } = createCatalog([approval], { catalogId: CATALOG_ID });
    openSurface([updateComponents(approvalComponent())], catalog);

    expect(screen.getByRole("heading")).toBeDefined();
    expect(catalog.toJson()).toMatchObject({
      components: { Approval: { description: APPROVAL_DESCRIPTION } },
    });
  });
});

describe("the example message in the instructions", () => {
  it("shows a pending approval", () => {
    const [, json = ""] = /```json\n(.+?)\n```/s.exec(cui.catalog.instructions ?? "") ?? [];
    const messages: unknown[] = z.array(z.unknown()).parse(JSON.parse(json));
    openSurface(messages.map((message) => AgentToRendererMessageSchema.parse(message)));

    expect(screen.getByRole("heading").textContent).toBe("Deploy to production?");
    expect(screen.getByRole("button", { name: "Deploy" }).matches(":disabled")).toBe(false);
  });
});

describe("a component with a strict props schema", () => {
  it("renders a bound prop", () => {
    const notice = implementBlock(
      defineBlock({
        name: "Notice",
        guide: {
          does: "Shows a notice.",
          useWhen: "The user needs to know something.",
          avoidWhen: "When the user must answer, use an approval instead.",
          emits: "nothing.",
        },
        props: z.strictObject({ title: z.string() }),
        events: [],
        bindableProps: ["title"],
        requiredForRender: ["title"],
        example: { title: "Saved" },
      }),
      ({ props }) => <p role="status">{props?.title}</p>,
    );
    openSurface(
      [
        updateComponents({ id: "root", component: "Notice", title: { "@path": "/title" } }),
        updateDataModel({ title: "Saved" }),
      ],
      createCatalog([notice], { catalogId: CATALOG_ID }).catalog,
    );

    expect(screen.getByRole("status").textContent).toBe("Saved");
  });
});

describe("an app that also uses the Basic catalog", () => {
  const appCatalog = basicCatalog.derive({
    catalogId: "https://example.com/catalogs/app/v1.json",
    instructions: cui.catalog.instructions ?? "",
    components: [...basicCatalog.components.keys(), ...cui.components],
  });

  it("renders both and receives the approval event", async () => {
    const { onAction } = openSurface(
      [
        updateComponents(
          { ...approvalComponent({ title: { "@path": "/title" } }), id: "deploy" },
          { id: "root", component: "Column", children: ["deploy"] },
        ),
        updateDataModel({ title: "Ship it?" }),
      ],
      appCatalog,
    );

    const region = await screen.findByRole("region", { name: "Ship it?" });
    await userEvent.click(within(region).getByRole("button", { name: "Approve" }));

    expect(onAction).toHaveBeenCalledWith(
      expect.objectContaining({ name: "approve", sourceComponentId: "deploy" }),
    );
  });

  it("tells repeated approvals apart by their data path", async () => {
    const { onAction } = openSurface(
      [
        updateComponents(
          {
            id: "root",
            component: "Column",
            children: { path: "/items", componentId: "item" },
          },
          { ...approvalComponent({ title: { "@path": "title" } }), id: "item" },
        ),
        updateDataModel({ items: [{ title: "First" }, { title: "Second" }] }),
      ],
      appCatalog,
    );

    const second = await screen.findByRole("region", { name: "Second" });
    await userEvent.click(within(second).getByRole("button", { name: "Approve" }));

    expect(onAction.mock.calls).toEqual([
      [
        expect.objectContaining({
          name: "approve",
          sourceComponentId: "item",
          context: { dataPath: "/items/1" },
        }),
      ],
    ]);
  });

  it("keeps both definitions in the document for the agent", () => {
    expect(appCatalog.toJson()).toMatchObject({
      instructions: cui.catalog.instructions,
      components: {
        Button: { type: "object" },
        Approval: {
          properties: { title: { $ref: "common_types.json#/$defs/DynamicString" } },
        },
      },
    });
  });

  it("can use both catalogs on one surface", async () => {
    const processor = new MessageProcessor<ReactCatalogComponent>([basicCatalog, cui.catalog]);
    processor.processMessages([
      { version: "1.0", createSurface: { surfaceId, catalogId: basicCatalog.id } },
      updateComponents(
        { id: "root", component: "Column", children: ["deploy"] },
        { ...approvalComponent(), id: "deploy", "@catalogId": CATALOG_ID },
      ),
    ]);
    const surface = processor.getSurface(surfaceId);
    render(surface === undefined ? null : <A2uiSurface surface={surface} />);

    expect(await screen.findByRole("region", { name: "Deploy to production?" })).toBeDefined();
  });
});
