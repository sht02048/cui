import { approval } from "@cuikit/registry/approval";
import { defineCatalog, type Spec } from "@json-render/core";
import { defineRegistry, JSONUIProvider, Renderer, schema } from "@json-render/react";
import { cleanup, render, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { type ComponentEvent, createCatalog, createRegistry } from "./index.js";

const definitions = [approval];

const approvalSpec = (props: Record<string, unknown> = {}): Spec => ({
  root: "deploy-approval",
  elements: {
    "deploy-approval": {
      type: "Approval",
      props: {
        title: "Deploy to production?",
        description: "This replaces the running version.",
        status: "pending",
        ...props,
      },
      children: [],
      on: {
        approve: {
          action: "cuiEvent",
          params: { event: "approve", componentId: "deploy-approval" },
        },
        decline: {
          action: "cuiEvent",
          params: { event: "decline", componentId: "deploy-approval" },
        },
      },
    },
  },
});

function renderSpec(spec: Spec, initialState: Record<string, unknown> = {}) {
  const onEvent = vi.fn<(event: ComponentEvent) => void>();
  const { registry, handlers } = createRegistry(definitions, { onEvent });
  render(
    <JSONUIProvider registry={registry} handlers={handlers} initialState={initialState}>
      <Renderer spec={spec} registry={registry} />
    </JSONUIProvider>,
  );
  return { onEvent };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("a pending approval", () => {
  it("shows the title, the description, and both buttons", () => {
    renderSpec(approvalSpec());

    expect(screen.getByRole("heading").textContent).toBe("Deploy to production?");
    expect(screen.getByText("This replaces the running version.")).toBeDefined();
    expect(screen.getByRole("button", { name: "Approve" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Decline" })).toBeDefined();
  });

  it("uses the button labels from the spec", () => {
    renderSpec(approvalSpec({ approveLabel: "Deploy", declineLabel: "Not now" }));

    expect(screen.getByRole("button", { name: "Deploy" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Not now" })).toBeDefined();
  });

  it("shows a title and a description bound to state", () => {
    renderSpec(
      approvalSpec({ title: { $state: "/title" }, description: { $state: "/description" } }),
      { title: "Delete the branch?", description: "It is already merged." },
    );

    expect(screen.getByRole("heading").textContent).toBe("Delete the branch?");
    expect(screen.getByText("It is already merged.")).toBeDefined();
  });

  it.each([
    { button: "Approve", event: "approve" },
    { button: "Decline", event: "decline" },
  ])("sends $event with the component id once", async ({ button, event }) => {
    const { onEvent } = renderSpec(approvalSpec());

    await userEvent.click(screen.getByRole("button", { name: button }));

    expect(onEvent.mock.calls).toEqual([[{ event, componentId: "deploy-approval" }]]);
  });
});

describe.each(["answered", "declined", "expired"])("an approval that is %s", (status) => {
  it.each(["Approve", "Decline"])("disables %s and sends nothing", async (name) => {
    const { onEvent } = renderSpec(approvalSpec({ status }));
    const button = screen.getByRole("button", { name });

    await userEvent.click(button);

    expect(button.matches(":disabled")).toBe(true);
    expect(onEvent).not.toHaveBeenCalled();
  });
});

describe("a spec that binds an event wrongly", () => {
  const bind = (params: Record<string, unknown>) => ({ action: "cuiEvent", params });

  it.each([
    {
      problem: "names the other event",
      on: { decline: bind({ event: "approve", componentId: "a" }) },
    },
    {
      problem: "names the other event in a list",
      on: { decline: [bind({ event: "approve", componentId: "a" })] },
    },
    { problem: "has no params", on: { decline: { action: "cuiEvent" } } },
    { problem: "has no binding", on: {} },
  ])("sends nothing and logs an error when it $problem", async ({ on }) => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { onEvent } = renderSpec({
      root: "a",
      elements: { a: { type: "Approval", props: { title: "Go?", status: "pending" }, on } },
    });

    await userEvent.click(screen.getByRole("button", { name: "Decline" }));

    expect(onEvent).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith(expect.stringContaining("on.decline"));
  });
});

describe("a spec with an unknown status", () => {
  it("fails catalog validation", () => {
    const catalog = createCatalog(definitions);

    expect(catalog.validate(approvalSpec()).success).toBe(true);
    expect(catalog.validate(approvalSpec({ status: "huge" })).success).toBe(false);
  });

  it("does not render", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    renderSpec(approvalSpec({ status: "huge" }));

    expect(screen.queryByRole("button")).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Approval"));
  });
});

describe("an app with its own catalog", () => {
  const appCatalog = defineCatalog(schema, {
    components: {
      Card: {
        description: "A card",
        props: z.object({ label: z.string() }),
        slots: ["default"],
      },
    },
    actions: {},
  });
  const app = defineRegistry(appCatalog, {
    components: {
      Card: ({ props, children }) => <article aria-label={props.label}>{children}</article>,
    },
  });
  const spec: Spec = {
    root: "card",
    elements: {
      card: { type: "Card", props: { label: "Release" }, children: ["deploy-approval"] },
      ...approvalSpec({ title: { $state: "/title" } }).elements,
    },
  };

  it("validates a spec that uses both catalogs", () => {
    const cuiCatalog = createCatalog(definitions);
    const catalog = defineCatalog(schema, {
      components: { ...appCatalog.data.components, ...cuiCatalog.data.components },
      actions: { ...appCatalog.data.actions, ...cuiCatalog.data.actions },
    });

    expect(catalog.validate(spec).success).toBe(true);
  });

  it("renders both and receives the approval event", async () => {
    const onEvent = vi.fn<(event: ComponentEvent) => void>();
    const cui = createRegistry(definitions, { onEvent });
    const registry = { ...app.registry, ...cui.registry };
    render(
      <JSONUIProvider
        registry={registry}
        handlers={cui.handlers}
        initialState={{ title: "Ship it?" }}
      >
        <Renderer spec={spec} registry={registry} />
      </JSONUIProvider>,
    );

    await userEvent.click(screen.getByRole("button", { name: "Approve" }));

    expect(screen.getByRole("article", { name: "Release" }).textContent).toContain("Ship it?");
    expect(onEvent.mock.calls).toEqual([[{ event: "approve", componentId: "deploy-approval" }]]);
  });

  it("tells repeated approvals apart by an id from each item", async () => {
    const onEvent = vi.fn<(event: ComponentEvent) => void>();
    const cui = createRegistry(definitions, { onEvent });
    const registry = { ...app.registry, ...cui.registry };
    const repeated: Spec = {
      root: "card",
      elements: {
        card: {
          type: "Card",
          props: { label: "Queue" },
          repeat: { statePath: "/items", key: "id" },
          children: ["item"],
        },
        item: {
          type: "Approval",
          props: { title: { $item: "title" }, status: "pending" },
          on: {
            approve: {
              action: "cuiEvent",
              params: { event: "approve", componentId: { $template: "approval-${id}" } },
            },
          },
        },
      },
    };
    const items = [
      { id: "1", title: "First" },
      { id: "2", title: "Second" },
    ];
    render(
      <JSONUIProvider registry={registry} handlers={cui.handlers} initialState={{ items }}>
        <Renderer spec={repeated} registry={registry} />
      </JSONUIProvider>,
    );

    const second = within(screen.getByRole("region", { name: "Second" }));
    await userEvent.click(second.getByRole("button", { name: "Approve" }));

    expect(onEvent.mock.calls).toEqual([[{ event: "approve", componentId: "approval-2" }]]);
  });
});
