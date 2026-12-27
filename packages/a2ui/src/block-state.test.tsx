import { A2uiSurface, type ReactCatalogComponent } from "@a2ui/react";
import {
  type A2uiErrorPayload,
  MessageProcessor,
  type ProcessableMessage,
  STRICT_VALIDATION,
} from "@a2ui/web_core";
import { basicCatalog } from "@a2ui/web_core/catalogs/basic/v1";
import { type BlockError, defineBlock, implementBlock } from "@cuikit/core";
import { approval } from "@cuikit/registry/approval";
import { act, cleanup, render, screen } from "@testing-library/react";
import { type ReactNode, StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { createCatalog, setStreaming } from "./index.js";

const anyText: unknown = expect.any(String);
const INVALID_NOTICE = "This block can't be shown.";
const surfaceId = "chat";

const throwingBlock = (name: string, invalidView: () => ReactNode) =>
  implementBlock(
    defineBlock({
      name,
      guide: {
        does: "Breaks.",
        useWhen: "A test needs a broken block.",
        avoidWhen: "In an app, use an approval instead.",
        emits: "nothing.",
      },
      props: z.object({}),
      events: [],
      bindableProps: [],
      requiredForRender: [],
      example: {},
    }),
    ({ state }) => {
      if (state === "invalid") {
        return invalidView();
      }
      throw new Error("It broke");
    },
  );

const broken = throwingBlock("Broken", () => <p>Broken notice</p>);
const shattered = throwingBlock("Shattered", () => {
  throw new Error("The notice broke too");
});

type Component = { id: string; component: string; [prop: string]: unknown };

const updateComponents = (...components: Component[]) =>
  ({ version: "1.0", updateComponents: { surfaceId, components } }) satisfies ProcessableMessage;

const updateDataModel = (value: Record<string, unknown>) =>
  ({
    version: "1.0",
    updateDataModel: { surfaceId, path: "/", value },
  }) satisfies ProcessableMessage;

const deploy = (props: Record<string, unknown> = {}): Component => ({
  id: "root",
  component: "Approval",
  title: "Deploy?",
  status: "pending",
  ...props,
});

const boundDeploy = deploy({ title: { "@path": "/title" } });
const column = (...children: string[]): Component => ({
  id: "root",
  component: "Column",
  children,
});

function openSurface() {
  const onError = vi.fn<(error: BlockError) => void>();
  const onSurfaceError = vi.fn<(error: A2uiErrorPayload) => void>();
  const cui = createCatalog([approval, broken, shattered], {
    catalogId: "https://example.com/catalogs/chat/v1.json",
    onError,
  });
  const catalog = basicCatalog.derive({
    catalogId: "https://example.com/catalogs/app/v1.json",
    components: [...basicCatalog.components.keys(), ...cui.components],
  });
  catalog.toJson();
  const processor = new MessageProcessor<ReactCatalogComponent>([catalog]);
  const connection = cui.connect(processor);
  processor.processMessages([
    { version: "1.0", createSurface: { surfaceId, catalogId: catalog.id } },
  ]);
  const surface = processor.getSurface(surfaceId);
  if (surface === undefined) {
    throw new Error("The surface was not created.");
  }
  surface.onError.subscribe(onSurfaceError);
  render(
    <StrictMode>
      <A2uiSurface surface={surface} />
    </StrictMode>,
  );
  return {
    catalogId: catalog.id,
    onError,
    onSurfaceError,
    connection,
    send: (...messages: ProcessableMessage[]) => {
      act(() => void processor.processMessagesWithErrors(messages));
    },
    sendStrictly: (message: ProcessableMessage) =>
      processor.processMessagesWithErrors(message, { validationConfig: STRICT_VALIDATION }),
    setSurfaceStreaming: (streaming: boolean) => {
      act(() => setStreaming(surface, streaming));
    },
  };
}

const placeholder = () => screen.queryByLabelText("Loading");

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("a block whose title is bound to data that has not arrived", () => {
  it("shows a placeholder, then the block in the same place", () => {
    const { onError, send } = openSurface();
    send(updateComponents(boundDeploy));

    expect(placeholder()?.getAttribute("aria-busy")).toBe("true");
    expect(screen.queryByRole("button")).toBeNull();

    send(updateDataModel({ title: "Deploy?" }));

    expect(placeholder()).toBeNull();
    expect(screen.getByRole("heading").textContent).toBe("Deploy?");
    expect(onError).not.toHaveBeenCalled();
  });

  it("shows the notice and reports once when the stream ends without it", () => {
    const { onError, onSurfaceError, send, setSurfaceStreaming } = openSurface();
    send(updateComponents(boundDeploy));
    setSurfaceStreaming(false);
    send(updateDataModel({ other: 1 }));
    send(updateDataModel({ title: null }));

    expect(screen.getByText(INVALID_NOTICE)).toBeDefined();
    expect(screen.queryByRole("button")).toBeNull();
    expect(onError.mock.calls).toEqual([
      [
        {
          block: "Approval",
          id: "root",
          issues: [{ path: "/title", message: anyText }],
        },
      ],
    ]);
    expect(onSurfaceError.mock.calls).toEqual([
      [expect.objectContaining({ code: "VALIDATION_FAILED", path: "/title", surfaceId })],
    ]);
  });

  it("shows a placeholder again when the host starts another stream", () => {
    const { send, setSurfaceStreaming } = openSurface();
    send(updateComponents(boundDeploy));
    setSurfaceStreaming(false);
    setSurfaceStreaming(true);

    expect(placeholder()).not.toBeNull();
  });

  it("reports each item of a list that has no title", async () => {
    const { onError, send, setSurfaceStreaming } = openSurface();
    send(
      updateComponents(
        { id: "root", component: "Column", children: { path: "/items", componentId: "item" } },
        { ...deploy({ title: { "@path": "title" } }), id: "item" },
      ),
      updateDataModel({ items: [{}, {}] }),
    );
    expect(await screen.findAllByLabelText("Loading")).toHaveLength(2);
    setSurfaceStreaming(false);

    expect(onError.mock.calls.map(([{ id }]) => id)).toEqual(["item", "item"]);
  });
});

describe.each([
  { problem: "an unknown status", props: { status: "huge" }, path: "/status" },
  { problem: "no title", props: { title: undefined }, path: "/title" },
])("a message that A2UI rejects for $problem", ({ props, path }) => {
  const error = {
    block: "Approval",
    id: "root",
    issues: [{ path, message: anyText }],
  };

  it("shows a placeholder, then the notice, and reports the error once", () => {
    const { onError, onSurfaceError, send, setSurfaceStreaming } = openSurface();
    const message = updateComponents(deploy(props));

    send(message);
    send(message);

    expect(placeholder()?.getAttribute("aria-busy")).toBe("true");
    expect(screen.queryByText(INVALID_NOTICE)).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();

    setSurfaceStreaming(false);

    expect(screen.getByText(INVALID_NOTICE)).toBeDefined();
    expect(screen.queryByRole("button")).toBeNull();
    expect(onError.mock.calls).toEqual([[error]]);
    expect(onSurfaceError).toHaveBeenCalledTimes(2);
  });

  it("shows the block once the agent sends it again without the mistake", () => {
    const { send, setSurfaceStreaming } = openSurface();
    send(updateComponents(deploy(props)));
    setSurfaceStreaming(false);
    expect(screen.getByText(INVALID_NOTICE)).toBeDefined();

    send(updateComponents(deploy()));

    expect(screen.queryByText(INVALID_NOTICE)).toBeNull();
    expect(screen.getByRole("heading").textContent).toBe("Deploy?");
  });

  it("keeps the block that is already on the surface", () => {
    const { onError, send } = openSurface();
    send(updateComponents(deploy()));
    send(updateComponents(deploy(props)));

    expect(screen.getByRole("heading").textContent).toBe("Deploy?");
    expect(onError.mock.calls).toEqual([[error]]);
  });

  it("shows the notice in a layout that already refers to the block", async () => {
    const { send, setSurfaceStreaming } = openSurface();
    send(updateComponents(column("deploy")));
    send(updateComponents({ ...deploy(props), id: "deploy" }));
    setSurfaceStreaming(false);

    expect(await screen.findByText(INVALID_NOTICE)).toBeDefined();
  });

  it("does not stop the agent from sending a layout without the block", () => {
    const { send, sendStrictly } = openSurface();
    send(updateComponents(column("deploy"), { ...deploy(props), id: "deploy" }));

    expect(sendStrictly(updateComponents(column()))).toEqual([]);
  });

  it("reports nothing after the host disconnects", () => {
    const { connection, onError, send } = openSurface();
    connection.unsubscribe();
    send(updateComponents(deploy(props)));

    expect(onError).not.toHaveBeenCalled();
  });
});

describe("a rejected message among other messages", () => {
  it("does not stop the messages after it", () => {
    const { onError, send } = openSurface();
    send(
      updateComponents({ ...deploy({ status: "huge" }), id: "broken" }),
      updateComponents(deploy()),
    );

    expect(screen.getByRole("heading").textContent).toBe("Deploy?");
    expect(screen.getAllByRole("button")).toHaveLength(2);
    expect(onError.mock.calls).toEqual([
      [expect.objectContaining({ block: "Approval", id: "broken" })],
    ]);
  });
});

describe("surfaces that A2UI rejects together with their components", () => {
  it("are each reported", () => {
    const { catalogId, onError, send } = openSurface();
    const createSurface = (id: string) =>
      ({
        version: "1.0",
        createSurface: { surfaceId: id, catalogId, components: [deploy({ status: "huge" })] },
      }) satisfies ProcessableMessage;
    send(createSurface("first"), createSurface("second"), createSurface("second"));

    expect(onError.mock.calls.map(([{ id }]) => id)).toEqual(["root", "root"]);
  });
});

describe("a message that A2UI rejects for another component", () => {
  it("is not reported as a CUI error", () => {
    const { onError, onSurfaceError, send } = openSurface();
    send(updateComponents({ id: "root", component: "Column", children: 5 }));

    expect(onSurfaceError).toHaveBeenCalledTimes(1);
    expect(onError).not.toHaveBeenCalled();
  });
});

describe("a block that throws", () => {
  it.each([
    { component: "Broken", notices: 1 },
    { component: "Shattered", notices: 0 },
  ])("leaves the other block on the surface ($component)", async ({ component, notices }) => {
    const { onError, onSurfaceError, send } = openSurface();
    send(
      updateComponents(
        column("broken", "deploy"),
        { id: "broken", component },
        { ...deploy(), id: "deploy" },
      ),
    );

    expect((await screen.findByRole("heading")).textContent).toBe("Deploy?");
    expect(screen.queryAllByText("Broken notice")).toHaveLength(notices);
    expect(onError.mock.calls).toEqual([
      [{ block: component, id: "broken", issues: [{ path: "", message: "It broke" }] }],
    ]);
    expect(onSurfaceError.mock.calls).toEqual([
      [expect.objectContaining({ code: "RENDER_FAILED", path: "/" })],
    ]);
  });
});
