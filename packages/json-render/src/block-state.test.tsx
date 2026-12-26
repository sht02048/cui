import { type BlockError, defineBlock, implementBlock } from "@cuikit/core";
import { approval } from "@cuikit/registry/approval";
import { createSpecStreamCompiler, type Spec, type UIElement } from "@json-render/core";
import { defineRegistry, JSONUIProvider, Renderer, schema } from "@json-render/react";
import { cleanup, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { createRegistry } from "./index.js";

const anyText: unknown = expect.any(String);
const INVALID_NOTICE = "This block can't be shown.";

const { registry: layout } = defineRegistry(
  schema.createCatalog({
    components: { Column: { props: z.object({}), slots: ["default"], description: "A column" } },
    actions: {},
  }),
  { components: { Column: ({ children }) => <div>{children}</div> } },
);

const fragile = implementBlock(
  defineBlock({
    name: "Fragile",
    guide: {
      does: "Breaks.",
      useWhen: "A test needs a broken block.",
      avoidWhen: "In an app, use an approval instead.",
      emits: "nothing.",
    },
    props: z.object({ title: z.string() }),
    events: [],
    bindableProps: [],
    requiredForRender: ["title"],
    example: { title: "Saved" },
  }),
  ({ state, props }) => {
    if (props?.title === "boom") {
      throw new Error("Fragile broke");
    }
    return <p>{props?.title ?? state}</p>;
  },
);

const bindTo = (componentId: unknown) => ({
  approve: { action: "cuiEvent", params: { event: "approve", componentId } },
});

const approvalSpec = (
  props: Record<string, unknown>,
  on: UIElement["on"] = bindTo("deploy"),
): Spec => ({
  root: "deploy",
  elements: { deploy: { type: "Approval", props, on } },
});

const valid = { title: "Deploy?", status: "pending" };

function setUp() {
  const onError = vi.fn<(error: BlockError) => void>();
  const cui = createRegistry([approval, fragile], { onEvent: () => {}, onError });
  const registry = { ...layout, ...cui.registry };
  const view = (spec: Spec, loading?: boolean, initialState: Record<string, unknown> = {}) => (
    <StrictMode>
      <JSONUIProvider registry={registry} handlers={cui.handlers} initialState={initialState}>
        <Renderer spec={spec} registry={registry} {...(loading === undefined ? {} : { loading })} />
      </JSONUIProvider>
    </StrictMode>
  );
  return { onError, view };
}

const placeholder = () => screen.queryByLabelText("Loading");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("a spec that streams", () => {
  it("shows a placeholder, then the block, as the patches arrive", () => {
    const { onError, view } = setUp();
    const compiler = createSpecStreamCompiler<Spec>({ root: "", elements: {} });
    const push = (path: string, value: unknown) =>
      compiler.push(`${JSON.stringify({ op: "add", path, value })}\n`).result;
    const { rerender } = render(view(push("/root", "deploy"), true));

    rerender(
      view(push("/elements/deploy", { type: "Approval", props: { title: "Deploy?" } }), true),
    );

    expect(placeholder()?.getAttribute("aria-busy")).toBe("true");
    expect(screen.queryByRole("button")).toBeNull();

    rerender(view(push("/elements/deploy/props/status", "pending"), true));

    expect(placeholder()).toBeNull();
    expect(screen.getByRole("heading").textContent).toBe("Deploy?");
    expect(screen.getAllByRole("button")).toHaveLength(2);
    expect(onError).not.toHaveBeenCalled();
  });
});

describe.each([
  { problem: "an unknown status", props: { ...valid, status: "huge" }, path: "/status" },
  { problem: "no title", props: { status: "pending" }, path: "/title" },
])("a finished spec with $problem", ({ props, path }) => {
  it("shows the notice and reports the error once", () => {
    const { onError, view } = setUp();
    const { rerender } = render(view(approvalSpec(props), true));
    expect(placeholder()).not.toBeNull();
    expect(onError).not.toHaveBeenCalled();

    rerender(view(approvalSpec(props), false));
    rerender(view(approvalSpec({ ...props }), false));

    expect(screen.getByText(INVALID_NOTICE)).toBeDefined();
    expect(screen.queryByRole("button")).toBeNull();
    expect(onError.mock.calls).toEqual([
      [{ block: "Approval", id: "deploy", issues: [{ path, message: anyText }] }],
    ]);
  });

  it("counts as finished and logs nothing without `loading`", () => {
    const { onError, view } = setUp();
    const { rerender } = render(view(approvalSpec(props)));
    rerender(view(approvalSpec({ ...props })));

    expect(screen.getByText(INVALID_NOTICE)).toBeDefined();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(console.warn).not.toHaveBeenCalled();
    expect(console.error).not.toHaveBeenCalled();
  });
});

describe("the id in an error", () => {
  it("is resolved for each item of a repeated block", () => {
    const { onError, view } = setUp();
    render(
      view(
        {
          root: "list",
          elements: {
            list: {
              type: "Column",
              props: {},
              repeat: { statePath: "/items", key: "id" },
              children: ["item"],
            },
            item: {
              type: "Approval",
              props: { title: { $item: "title" }, status: "huge" },
              on: bindTo({ $template: "approval-${id}" }),
            },
          },
        },
        false,
        {
          items: [
            { id: "1", title: "First" },
            { id: "2", title: "Second" },
          ],
        },
      ),
    );

    expect(onError.mock.calls.map(([{ id }]) => id)).toEqual(["approval-1", "approval-2"]);
  });

  it("is undefined when the spec binds no event", () => {
    const { onError, view } = setUp();
    render(view(approvalSpec({ ...valid, status: "huge" }, {})));

    expect(onError.mock.calls.map(([{ id }]) => id)).toEqual([undefined]);
  });
});

describe("a block that throws", () => {
  it("shows its notice, is reported once, and recovers with new props", () => {
    const { onError, view } = setUp();
    const spec = (title: string): Spec => ({
      root: "list",
      elements: {
        list: { type: "Column", props: {}, children: ["broken", "deploy"] },
        broken: { type: "Fragile", props: { title } },
        ...approvalSpec(valid).elements,
      },
    });
    const { rerender } = render(view(spec("boom")));
    rerender(view(spec("boom")));

    expect(screen.getByText("invalid")).toBeDefined();
    expect(screen.getByRole("heading").textContent).toBe("Deploy?");
    expect(onError.mock.calls).toEqual([
      [{ block: "Fragile", id: undefined, issues: [{ path: "", message: "Fragile broke" }] }],
    ]);

    rerender(view(spec("Fixed")));

    expect(screen.getByText("Fixed")).toBeDefined();
  });
});
