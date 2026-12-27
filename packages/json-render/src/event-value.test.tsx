import { defineBlock, implementBlock } from "@cuikit/core";
import type { Spec, UIElement } from "@json-render/core";
import { defineRegistry, JSONUIProvider, Renderer, schema } from "@json-render/react";
import { cleanup, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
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

function renderSpec(spec: Spec, initialState: Record<string, unknown> = {}) {
  const onEvent = vi.fn<(event: ComponentEvent) => void>();
  const cui = createRegistry([reply], { onEvent });
  const registry = { ...layout, ...cui.registry };
  render(
    <JSONUIProvider registry={registry} handlers={cui.handlers} initialState={initialState}>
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
      note: "Idle",
      items: [
        { id: "1", text: "First" },
        { id: "2", text: "Second" },
      ],
    },
  );

  await click("Send Second");

  expect(screen.getByRole("status").textContent).toBe("Sending");
  expect(onEvent.mock.calls).toEqual([
    [{ event: "send", componentId: "reply-2", value: { text: "Second", edited: false } }],
  ]);
});
