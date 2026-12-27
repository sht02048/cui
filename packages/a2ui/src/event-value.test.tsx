import { A2uiSurface, type ReactCatalogComponent } from "@a2ui/react";
import { type ActionListener, MessageProcessor, type ProcessableMessage } from "@a2ui/web_core";
import { basicCatalog } from "@a2ui/web_core/catalogs/basic/v1";
import { defineBlock, implementBlock } from "@cuikit/core";
import { cleanup, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { z } from "zod";

import { createCatalog } from "./index.js";

const surfaceId = "chat";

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

const { components } = createCatalog([reply], {
  catalogId: "https://example.com/catalogs/chat/v1.json",
});
const catalog = basicCatalog.derive({
  catalogId: "https://example.com/catalogs/app/v1.json",
  components: [...basicCatalog.components.keys(), ...components],
});
catalog.toJson();

type Components = { id: string; component: string; [prop: string]: unknown }[];

function openSurface(surfaceComponents: Components, value: Record<string, unknown> = {}) {
  const onAction = vi.fn<ActionListener>();
  const processor = new MessageProcessor<ReactCatalogComponent>([catalog], onAction);
  const messages: ProcessableMessage[] = [
    { version: "1.0", createSurface: { surfaceId, catalogId: catalog.id } },
    { version: "1.0", updateComponents: { surfaceId, components: surfaceComponents } },
    { version: "1.0", updateDataModel: { surfaceId, path: "/", value } },
  ];
  processor.processMessages(messages);
  const surface = processor.getSurface(surfaceId);
  render(surface === undefined ? null : <A2uiSurface surface={surface} />);
  return onAction;
}

const click = async (name: string) => userEvent.click(await screen.findByRole("button", { name }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("sends the value, with defaults filled in, in the context of the action", async () => {
  const onAction = openSurface([{ id: "root", component: "Reply", text: "Hi" }]);

  await click("Send Hi");

  expect(onAction.mock.calls).toEqual([
    [
      expect.objectContaining({
        name: "send",
        sourceComponentId: "root",
        context: { value: { text: "Hi", edited: false } },
      }),
    ],
  ]);
});

it("sends an event without a value with an empty context", async () => {
  const onAction = openSurface([{ id: "root", component: "Reply", text: "Hi" }]);

  await click("Dismiss");

  expect(onAction.mock.calls).toEqual([
    [expect.objectContaining({ name: "dismiss", context: {} })],
  ]);
});

it("sends the value together with the data path inside a list", async () => {
  const onAction = openSurface(
    [
      { id: "root", component: "Column", children: { path: "/items", componentId: "item" } },
      { id: "item", component: "Reply", text: { "@path": "text" } },
    ],
    { items: [{ text: "First" }, { text: "Second" }] },
  );

  await click("Send Second");

  expect(onAction.mock.calls).toEqual([
    [
      expect.objectContaining({
        sourceComponentId: "item",
        context: { value: { text: "Second", edited: false }, dataPath: "/items/1" },
      }),
    ],
  ]);
});

it("sends nothing and logs one error when the value does not match", async () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  const onAction = openSurface([{ id: "root", component: "Reply", text: "" }]);

  await click("Send");

  expect(onAction).not.toHaveBeenCalled();
  expect(error).toHaveBeenCalledTimes(1);
  expect(error).toHaveBeenCalledWith(expect.stringMatching(/Reply did not send `send`: .*text/s));
});
