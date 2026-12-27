import { type Block, type BlockError, defineBlock, implementBlock } from "@cuikit/core";
import { defineDirective, type Spec, type UIElement } from "@json-render/core";
import {
  defineRegistry,
  JSONUIProvider,
  type JSONUIProviderProps,
  Renderer,
  schema,
} from "@json-render/react";
import { cleanup, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { type ComponentEvent, createRegistry } from "./index.js";

const reply = implementBlock(
  defineBlock({
    name: "Reply",
    guide: {
      does: "Shows a reply that the user can send.",
      useWhen: "The agent wrote a reply.",
      avoidWhen: "When there is nothing to send, use text instead.",
      emits: "`send` with the text, or `dismiss`.",
    },
    props: z.object({ text: z.string() }),
    events: ["send", "dismiss"],
    eventValues: {
      send: z.object({ text: z.string().min(1), edited: z.boolean().default(false) }),
    },
    bindableProps: ["text"],
    requiredForRender: ["text"],
    example: { text: "Thanks!" },
  }),
  ({ props, emit }) => (
    <>
      <button type="button" onClick={() => emit("send", { text: props?.text ?? "" })}>
        Send {props?.text}
      </button>
      <button type="button" onClick={() => emit("dismiss")}>
        Dismiss
      </button>
    </>
  ),
);

const { registry: layout } = defineRegistry(
  schema.createCatalog({
    components: {
      Column: { props: z.object({}), slots: ["default"], description: "A column" },
      Note: { props: z.object({ text: z.string().nullable() }), slots: [], description: "A note" },
    },
    actions: {},
  }),
  {
    components: {
      Column: ({ children }) => <div>{children}</div>,
      Note: ({ props }) => <p role="status">{props.text}</p>,
    },
  },
);

const bind = (event: string, params: Record<string, unknown> = {}) => ({
  action: "cuiEvent",
  params: { event, componentId: "reply", ...params },
});

const replySpec = (text: string, on: UIElement["on"]): Spec => ({
  root: "reply",
  elements: { reply: { type: "Reply", props: { text }, ...(on === undefined ? {} : { on }) } },
});

function renderSpec(
  spec: Spec,
  host: Pick<JSONUIProviderProps, "initialState" | "functions" | "directives"> = {},
  blocks: readonly Block[] = [reply],
  onError: (error: BlockError) => void = () => {},
) {
  const onEvent = vi.fn<(event: ComponentEvent) => void>();
  const cui = createRegistry(blocks, { onEvent, onError });
  const registry = { ...layout, ...cui.registry };
  render(
    <JSONUIProvider registry={registry} handlers={cui.handlers} {...host}>
      <Renderer spec={spec} registry={registry} />
    </JSONUIProvider>,
  );
  return onEvent;
}

const click = (name: string) => userEvent.click(screen.getByRole("button", { name }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("passes the value, with defaults filled in, to onEvent", async () => {
  const onEvent = renderSpec(replySpec("Hi", { send: bind("send") }));

  await click("Send Hi");

  expect(onEvent.mock.calls).toEqual([
    [{ event: "send", componentId: "reply", value: { text: "Hi", edited: false } }],
  ]);
});

it("sends nothing and logs one error when the value does not match", async () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  const onEvent = renderSpec(replySpec("", { send: bind("send") }));

  await click("Send");

  expect(onEvent).not.toHaveBeenCalled();
  expect(error).toHaveBeenCalledTimes(1);
  expect(error).toHaveBeenCalledWith(expect.stringMatching(/Reply did not send `send`: .*text/s));
});

it("ignores a value that the spec writes itself", async () => {
  const forged = { value: { text: "Forged" } };
  const onEvent = renderSpec(
    replySpec("Hi", { send: bind("send", forged), dismiss: bind("dismiss", forged) }),
  );

  await click("Send Hi");
  await click("Dismiss");

  expect(onEvent.mock.calls).toStrictEqual([
    [{ event: "send", componentId: "reply", value: { text: "Hi", edited: false } }],
    [{ event: "dismiss", componentId: "reply" }],
  ]);
});

it("drops a value that the spec writes in a watcher or a follow-up action", async () => {
  const forged = bind("send", { value: { text: "Forged" } });
  const onEvent = renderSpec(
    {
      root: "reply",
      elements: {
        reply: {
          type: "Reply",
          props: { text: "Hi" },
          on: {
            send: { ...bind("send"), onSuccess: forged },
            dismiss: [
              { action: "setState", params: { statePath: "/draft", value: "Changed" } },
              bind("dismiss"),
            ],
          },
          watch: { "/draft": forged },
        },
      },
    },
    { initialState: { draft: "First" } },
  );

  await click("Send Hi");
  await click("Dismiss");

  const values = onEvent.mock.calls.flatMap(([event]) => ("value" in event ? [event.value] : []));
  expect(onEvent).toHaveBeenCalledTimes(4);
  expect(values).toEqual([{ text: "Hi", edited: false }]);
});

it.each([{ value: null }, { value: { $state: "/secret" } }])(
  "passes $value on as the user picked it",
  async ({ value }) => {
    const picker = implementBlock(
      defineBlock({
        name: "Picker",
        guide: { ...reply.guide, emits: "`pick` with the choice." },
        props: z.object({}),
        events: ["pick"],
        eventValues: { pick: z.record(z.string(), z.string()).nullable() },
        bindableProps: [],
        requiredForRender: [],
        example: {},
      }),
      ({ emit }) => (
        <button type="button" onClick={() => emit("pick", value)}>
          Pick
        </button>
      ),
    );
    const onEvent = renderSpec(
      { root: "a", elements: { a: { type: "Picker", props: {}, on: { pick: bind("pick") } } } },
      { initialState: { secret: "hidden" } },
      [picker],
    );

    await click("Pick");

    expect(onEvent.mock.calls).toEqual([[{ event: "pick", componentId: "reply", value }]]);
  },
);

describe("a host function in the id of a block that throws", () => {
  const functions = {
    broken: () => {
      throw new Error("The host broke");
    },
  };
  const on = { send: bind("send", { componentId: { $computed: "broken" } }) };
  const fragile = implementBlock(
    defineBlock({ ...reply, name: "Fragile", eventValues: {} }),
    ({ state }) => {
      if (state === "ready") {
        throw new Error("Fragile broke");
      }
      return <p>{state}</p>;
    },
  );

  it("does not remove a block that is ready", () => {
    renderSpec(replySpec("Hi", on), { functions });

    expect(screen.getByRole("button", { name: "Send Hi" })).toBeDefined();
  });

  it.each([
    { problem: "has invalid props", props: {} },
    { problem: "throws", props: { text: "Hi" } },
  ])("still reports a block that $problem", ({ props }) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const onError = vi.fn<(error: BlockError) => void>();
    const spec: Spec = { root: "a", elements: { a: { type: "Fragile", props, on } } };
    renderSpec(spec, { functions }, [fragile], onError);

    expect(screen.getByText("invalid")).toBeDefined();
    expect(onError.mock.calls.map(([{ block, id }]) => [block, id])).toEqual([
      ["Fragile", undefined],
    ]);
  });
});

it("runs every action of the event and resolves the id of a repeated block", async () => {
  const onEvent = renderSpec(
    {
      root: "page",
      elements: {
        page: { type: "Column", props: {}, children: ["list", "note"] },
        list: {
          type: "Column",
          props: {},
          repeat: { statePath: "/items", key: "id" },
          children: ["item"],
        },
        item: {
          type: "Reply",
          props: { text: { $item: "text" } },
          on: {
            send: [
              { action: "setState", params: { statePath: "/note", value: "Sending" } },
              bind("send", { componentId: { $template: "reply-${id}" } }),
            ],
          },
        },
        note: { type: "Note", props: { text: { $state: "/note" } } },
      },
    },
    {
      initialState: {
        note: "Idle",
        items: [
          { id: "1", text: "First" },
          { id: "2", text: "Second" },
        ],
      },
    },
  );

  await click("Send Second");

  expect(screen.getByRole("status").textContent).toBe("Sending");
  expect(onEvent.mock.calls).toEqual([
    [{ event: "send", componentId: "reply-2", value: { text: "Second", edited: false } }],
  ]);
});

it("resolves the functions and directives of the host in the params", async () => {
  const shout = defineDirective({
    name: "$shout",
    schema: z.object({ $shout: z.string() }),
    resolve: ({ $shout }) => $shout.toUpperCase(),
  });
  const onEvent = renderSpec(
    {
      root: "page",
      elements: {
        page: { type: "Column", props: {}, children: ["reply", "note"] },
        reply: {
          type: "Reply",
          props: { text: "Hi" },
          on: {
            send: [
              {
                action: "setState",
                params: { statePath: "/note", value: { $shout: "sending" } },
              },
              bind("send", { componentId: { $computed: "replyId" } }),
            ],
          },
        },
        note: { type: "Note", props: { text: { $state: "/note" } } },
      },
    },
    {
      initialState: { note: "Idle" },
      functions: { replyId: () => "reply-7" },
      directives: [shout],
    },
  );

  await click("Send Hi");

  expect(screen.getByRole("status").textContent).toBe("SENDING");
  expect(onEvent.mock.calls).toEqual([
    [{ event: "send", componentId: "reply-7", value: { text: "Hi", edited: false } }],
  ]);
});
