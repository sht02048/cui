import { draft } from "@cuikit/registry/draft";
import type { Spec } from "@json-render/core";
import { JSONUIProvider, Renderer } from "@json-render/react";
import { cleanup, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { type ComponentEvent, createRegistry } from "./index.js";

const email = {
  kind: "email",
  title: "Send this reply to Tomas?",
  to: "tomas@example.com",
  subject: "Re: Launch notes",
  body: "Hi Tomas,\n\nThe notes are ready.",
  status: "pending",
};

const bind = (event: string) => ({ action: "cuiEvent", params: { event, componentId: "reply" } });

const draftSpec = (props: Record<string, unknown>): Spec => ({
  root: "reply",
  elements: {
    reply: { type: "Draft", props, on: { send: bind("send"), dismiss: bind("dismiss") } },
  },
});

function openDraft(props: Record<string, unknown>, loading = false) {
  const onEvent = vi.fn<(event: ComponentEvent) => void>();
  const { registry, handlers } = createRegistry([draft], { onEvent });
  const view = (next: Record<string, unknown>, isLoading: boolean) => (
    <JSONUIProvider registry={registry} handlers={handlers}>
      <Renderer spec={draftSpec(next)} registry={registry} loading={isLoading} />
    </JSONUIProvider>
  );
  const { rerender } = render(view(props, loading));
  return {
    readEvents: () => onEvent.mock.calls.map(([{ componentId: _componentId, ...event }]) => event),
    send: (next: Record<string, unknown>, isLoading = false) => rerender(view(next, isLoading)),
  };
}

function openWithoutBody() {
  const { body: _body, ...props } = email;
  const { send } = openDraft(props, true);
  return {
    sendBody: (body: string) => send({ ...props, body }, true),
    endStream: () => send(props),
  };
}

const slot = (name: string) => document.querySelector<HTMLElement>(`[data-cui-slot="${name}"]`);
const slots = () =>
  [...document.querySelectorAll<HTMLElement>("[data-cui-slot]")].map(
    ({ dataset }) => dataset["cuiSlot"],
  );
const attributes = () => Object.fromEntries(Object.entries(slot("draft")?.dataset ?? {}));
const readRecord = () => {
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(screen.queryByRole("button")).toBeNull();
  return [...(slot("draft")?.children ?? [])].map(({ textContent }) => textContent);
};
const isLocked = () => screen.getByRole("button", { name: "Not now" }).matches(":disabled");
const click = (name: string) => userEvent.click(screen.getByRole("button", { name }));
const addToBody = (text: string) =>
  userEvent.type(screen.getByRole("textbox", { name: "Body" }), text);

afterEach(cleanup);

describe("the parts of a draft", () => {
  it("have their names while the user can edit", async () => {
    openDraft(email);
    await addToBody("!");

    const line = ["draft-line", "draft-label", "draft-field", "draft-field-size", "draft-input"];
    expect(slots()).toEqual([
      "draft",
      "draft-header",
      "draft-kind",
      "draft-edited",
      "draft-undo",
      "draft-result",
      "draft-title",
      "draft-paper",
      ...line,
      ...line,
      ...line.slice(2),
      "draft-actions",
      "draft-dismiss",
      "draft-send",
      "draft-note",
    ]);
    expect(attributes()).toEqual({
      cuiSlot: "draft",
      cuiState: "ready",
      cuiStatus: "pending",
      cuiKind: "email",
    });
    expect(slot("draft")).toBe(screen.getByRole("region", { name: "Send this reply to Tomas?" }));
  });

  it("have their names in the record", () => {
    openDraft({ ...email, status: "answered", edited: true });

    expect(slots()).toEqual([
      "draft",
      "draft-result-mark",
      "draft-result",
      "draft-title",
      "draft-result-edited",
    ]);
    expect(slot("draft-result-mark")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("have their names while the block streams, then when it cannot be shown", () => {
    const { endStream } = openWithoutBody();
    const line = "draft-placeholder-line";
    expect(slots()).toEqual([
      "draft",
      "draft-placeholder-kind",
      "draft-placeholder-title",
      "draft-paper",
      line,
      line,
      line,
    ]);
    expect(attributes()).toEqual({ cuiSlot: "draft", cuiState: "streaming" });

    endStream();

    expect(slots()).toEqual(["draft", "draft-invalid"]);
    expect(attributes()).toEqual({ cuiSlot: "draft", cuiState: "invalid" });
  });
});

describe("the record", () => {
  it.each([
    { props: { status: "answered" }, record: ["✓", "Sent", "Re: Launch notes"] },
    {
      props: { status: "answered", edited: true },
      record: ["✓", "Sent", "Re: Launch notes", "· edited"],
    },
    { props: { status: "answered", subject: " " }, record: ["✓", "Sent", "tomas@example.com"] },
    {
      props: { status: "answered", kind: "message", to: "#launch" },
      record: ["✓", "Sent", "#launch"],
    },
    { props: { status: "declined", edited: true }, record: ["Not sent", "Re: Launch notes"] },
    { props: { status: "expired" }, record: ["–", "Expired", "Send this reply to Tomas?"] },
  ])("of $props is $record", ({ props, record }) => {
    openDraft({ ...email, ...props });

    expect(readRecord()).toEqual(record);
  });

  it("has the subject that the user sent, and says that it was edited", async () => {
    const { send } = openDraft(email);
    await userEvent.type(screen.getByRole("textbox", { name: "Subject" }), "!");
    await click("Send");

    send({ ...email, status: "answered" });
    expect(readRecord()).toEqual(["✓", "Sent", "Re: Launch notes!", "· edited"]);

    send({ ...email, subject: "Re: Launch notes!", status: "answered" });
    expect(readRecord()).toEqual(["✓", "Sent", "Re: Launch notes!", "· edited"]);
  });

  it.each([{ first: "declined" }, { first: "pending" }])(
    "drops an edit that the user dismissed when the draft is sent after $first",
    async ({ first }) => {
      const { send } = openDraft(email);
      await userEvent.type(screen.getByRole("textbox", { name: "Subject" }), "!");
      await click("Not now");

      send({ ...email, status: first });
      send({ ...email, status: "answered" });

      expect(readRecord()).toEqual(["✓", "Sent", "Re: Launch notes"]);
    },
  );

  it("keeps the subject that was sent when the agent answers with other text", async () => {
    const { send } = openDraft(email);
    await userEvent.type(screen.getByRole("textbox", { name: "Subject" }), "!");
    await click("Send");

    send({ ...email, body: "Shortened by the agent.", status: "answered" });

    expect(readRecord()).toEqual(["✓", "Sent", "Re: Launch notes!", "· edited"]);
  });

  it("does not call a later draft edited", async () => {
    const { send } = openDraft(email);
    await addToBody("!");
    await click("Send");
    send({ ...email, status: "answered" });

    send({ ...email, subject: "Another email", body: "Other text", status: "answered" });

    expect(readRecord()).toEqual(["✓", "Sent", "Another email"]);
  });

  it("ignores an edit that the user did not send", async () => {
    const { send } = openDraft(email);
    await userEvent.type(screen.getByRole("textbox", { name: "Subject" }), "!");

    send({ ...email, status: "answered" });

    expect(readRecord()).toEqual(["✓", "Sent", "Re: Launch notes"]);
  });

  it("is announced from a region that stays on the page", () => {
    const { send } = openDraft(email);
    const result = slot("draft-result");
    expect(result?.getAttribute("aria-live")).toBe("polite");
    expect(result?.textContent).toBe("");

    send({ ...email, status: "answered" });

    expect(slot("draft-result")).toBe(result);
    expect(result?.textContent).toBe("Sent");
  });
});

describe("the lock after an answer", () => {
  it("stays while the agent repeats its draft or the text that was sent", async () => {
    const { send } = openDraft(email);
    await addToBody("!");
    await click("Send");

    send({ ...email, title: "Sending" });
    expect(isLocked()).toBe(true);

    send({ ...email, body: `${email.body}!` });
    expect(isLocked()).toBe(true);
  });

  it("stays while the agent repeats the sent text one field at a time", async () => {
    const { readEvents, send } = openDraft(email);
    await userEvent.type(screen.getByRole("textbox", { name: "Subject" }), "!");
    await addToBody("!");
    await click("Send");

    const subject = `${email.subject}!`;
    const body = `${email.body}!`;
    send({ ...email, subject });
    expect(isLocked()).toBe(true);
    expect(screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Body" }).value).toBe(body);

    send({ ...email, subject, body });
    expect(isLocked()).toBe(true);

    send(email);
    expect(isLocked()).toBe(true);

    send({ ...email, subject, body, status: "answered" });
    expect(readRecord()).toEqual(["✓", "Sent", subject, "· edited"]);
    expect(readEvents()).toHaveLength(1);
  });

  it("stays while the agent repeats the sent text without its outer spaces", async () => {
    const { send } = openDraft(email);
    await addToBody("!{enter}");
    await click("Send");

    send({ ...email, body: `${email.body}!` });

    expect(isLocked()).toBe(true);
  });

  it.each(["Send", "Not now"])("ends when a new draft arrives after %s", async (name) => {
    const { readEvents, send } = openDraft(email);
    await click(name);

    send({ ...email, body: "A shorter one." });
    expect(isLocked()).toBe(false);

    await click("Send");
    expect(readEvents().at(-1)).toMatchObject({
      event: "send",
      value: { body: "A shorter one.", edited: false },
    });
  });

  it.each(["answered", "declined", "expired"])(
    "ends with the new draft when its text came with %s first",
    async (status) => {
      const { readEvents, send } = openDraft(email);
      await click("Send");
      const next = { ...email, to: "ana@example.com", body: "Hi Ana" };

      send({ ...next, status });
      send(next);

      expect(screen.queryByText("Edited")).toBeNull();
      await click("Send");
      expect(readEvents().at(-1)).toMatchObject({
        value: { to: "ana@example.com", body: "Hi Ana", edited: false },
      });
    },
  );

  it("ends with the first draft when the agent takes another one back", async () => {
    const { send } = openDraft(email);
    await click("Send");

    send({ ...email, to: "ana@example.com", body: "Hi Ana", status: "answered" });
    send({ ...email, status: "declined" });
    send(email);

    expect(screen.getByRole<HTMLTextAreaElement>("textbox", { name: "To" }).value).toBe(email.to);
    expect(screen.queryByText("Edited")).toBeNull();
    expect(isLocked()).toBe(false);
  });

  it("ends when the agent opens the draft again, and the edit is still there", async () => {
    const { send } = openDraft(email);
    await addToBody("!");
    await click("Send");

    send({ ...email, status: "answered" });
    send(email);

    expect(isLocked()).toBe(false);
    expect(screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Body" }).value).toBe(
      `${email.body}!`,
    );
  });
});
