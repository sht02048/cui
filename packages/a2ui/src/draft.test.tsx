import { A2uiSurface, type ReactCatalogComponent } from "@a2ui/react";
import { type ActionListener, MessageProcessor, type ProcessableMessage } from "@a2ui/web_core";
import { draft } from "@cuikit/registry/draft";
import { act, cleanup, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createCatalog, setStreaming } from "./index.js";

const surfaceId = "chat";
const { catalog } = createCatalog([draft], {
  catalogId: "https://example.com/catalogs/chat/v1.json",
});

const email = {
  kind: "email",
  title: "Send this reply to Tomas?",
  to: "tomas@example.com",
  subject: "Re: Launch notes",
  body: "Hi Tomas,\n\nThe notes are ready.",
  status: "pending",
};
const message = {
  kind: "message",
  title: "Post this to #launch?",
  to: "#launch",
  body: "The notes are up.",
  sendLabel: "Post",
  status: "pending",
};

const updateComponents = (props: Record<string, unknown>): ProcessableMessage => ({
  version: "1.0",
  updateComponents: { surfaceId, components: [{ id: "root", component: "Draft", ...props }] },
});

function openDraft(props: Record<string, unknown>) {
  const onAction = vi.fn<ActionListener>();
  const processor = new MessageProcessor<ReactCatalogComponent>([catalog], onAction);
  processor.processMessages([
    { version: "1.0", createSurface: { surfaceId, catalogId: catalog.id } },
    updateComponents(props),
  ]);
  const surface = processor.getSurface(surfaceId);
  if (surface === undefined) {
    throw new Error("The surface was not created.");
  }
  render(<A2uiSurface surface={surface} />);
  const process = (next: ProcessableMessage) => act(() => processor.processMessages([next]));
  return {
    readEvents: () =>
      onAction.mock.calls.map(([{ name, context }]) => ({ event: name, ...context })),
    send: (next: Record<string, unknown>) => process(updateComponents(next)),
    sendData: (value: Record<string, unknown>) =>
      process({ version: "1.0", updateDataModel: { surfaceId, path: "/", value } }),
    endStream: () => act(() => setStreaming(surface, false)),
  };
}

function openWithoutBody() {
  const { sendData, endStream } = openDraft({ ...email, body: { "@path": "/body" } });
  return { sendBody: (body: string) => sendData({ body }), endStream };
}

const field = (name: string) => screen.getByRole<HTMLTextAreaElement>("textbox", { name });
const button = (name: string) => screen.getByRole("button", { name });
const readFields = () =>
  screen.getAllByRole<HTMLTextAreaElement>("textbox").map(({ value }) => value);

async function rewrite(name: string, text: string) {
  await userEvent.clear(field(name));
  await userEvent.type(field(name), text);
}

afterEach(cleanup);

describe("an email", () => {
  it("shows its kind, the question, and every part of the draft", () => {
    openDraft(email);

    expect(screen.getByText("Email")).toBeDefined();
    expect(screen.getByRole("heading").textContent).toBe("Send this reply to Tomas?");
    expect(field("To").value).toBe("tomas@example.com");
    expect(field("Subject").value).toBe("Re: Launch notes");
    expect(field("Body").value).toBe("Hi Tomas,\n\nThe notes are ready.");
    expect(screen.getAllByRole("button").map(({ textContent }) => textContent)).toEqual([
      "Not now",
      "Send",
    ]);
    expect(
      screen.getByText("Tap any part to edit. Nothing goes out until you send it."),
    ).toBeDefined();
  });

  it("sends the draft once and locks the buttons and the fields", async () => {
    const { readEvents } = openDraft(email);

    await userEvent.click(button("Send"));
    await userEvent.click(button("Send"));
    await userEvent.click(button("Not now"));
    await userEvent.type(field("Body"), " More");

    const { to, subject, body } = email;
    expect(readEvents()).toStrictEqual([
      { event: "send", value: { to, subject, body, edited: false } },
    ]);
    expect(button("Send").matches(":disabled")).toBe(true);
    expect(button("Not now").matches(":disabled")).toBe(true);
    expect(field("Body").value).toBe(body);
  });

  it("sends the text that the user edited", async () => {
    const { readEvents } = openDraft(email);

    await rewrite("Body", "Hi,{enter}Here they are.");
    await userEvent.click(button("Send"));

    expect(readEvents()).toStrictEqual([
      {
        event: "send",
        value: {
          to: "tomas@example.com",
          subject: "Re: Launch notes",
          body: "Hi,\nHere they are.",
          edited: true,
        },
      },
    ]);
  });

  it("keeps the recipient and the subject on one line", async () => {
    openDraft(email);

    await rewrite("To", "ana@example.com{enter}");
    await userEvent.clear(field("Subject"));
    await userEvent.click(field("Subject"));
    await userEvent.paste("Launch\nnotes");

    expect(readFields()).toEqual(["ana@example.com", "Launch notes", email.body]);
  });

  it("has an empty subject to fill in when the agent sent none", async () => {
    const { subject: _subject, ...withoutSubject } = email;
    const { readEvents } = openDraft(withoutSubject);
    expect(field("Subject").value).toBe("");

    await userEvent.click(button("Send"));

    expect(readEvents()).toMatchObject([{ value: { subject: "", edited: false } }]);
  });

  it("does not count other line breaks from the agent as an edit", async () => {
    const { readEvents } = openDraft({ ...email, subject: "Launch\r\nnotes", body: "Hi,\r\nSam" });

    await userEvent.type(field("Body"), "!{backspace}");
    expect(screen.queryByText("Edited")).toBeNull();
    await userEvent.click(button("Send"));

    expect(readEvents()).toMatchObject([
      { value: { subject: "Launch notes", body: "Hi,\nSam", edited: false } },
    ]);
  });

  it.each(["To", "Body"])("cannot be sent while %s is blank", async (name) => {
    const { readEvents } = openDraft(email);

    await rewrite(name, " ");
    await userEvent.click(button("Send"));

    expect(readEvents()).toEqual([]);
    expect(button("Send").matches(":disabled")).toBe(true);
    expect(button("Not now").matches(":disabled")).toBe(false);
  });
});

describe("a message", () => {
  it("has a channel and no subject", async () => {
    const { readEvents } = openDraft(message);
    expect(screen.getByText("Message")).toBeDefined();
    expect(field("Channel").value).toBe("#launch");
    expect(screen.queryByRole("textbox", { name: "Subject" })).toBeNull();

    await userEvent.click(button("Post"));

    expect(readEvents()).toStrictEqual([
      { event: "send", value: { to: "#launch", body: "The notes are up.", edited: false } },
    ]);
  });

  it("drops a subject that the agent sent", async () => {
    const { readEvents } = openDraft({ ...message, subject: "Launch" });

    await userEvent.click(button("Post"));

    expect(readEvents()).toStrictEqual([
      { event: "send", value: { to: "#launch", body: "The notes are up.", edited: false } },
    ]);
  });
});

it("sends dismiss without a value", async () => {
  const { readEvents } = openDraft(email);

  await rewrite("Body", "Never mind");
  await userEvent.click(button("Not now"));

  expect(readEvents()).toStrictEqual([{ event: "dismiss" }]);
  expect(button("Send").matches(":disabled")).toBe(true);
});

describe("an edit", () => {
  it.each(["To", "Subject", "Body"])("of %s can be undone", async (name) => {
    openDraft(email);
    expect(screen.queryByText("Edited")).toBeNull();
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();

    await rewrite(name, "Something else");
    expect(screen.getByText("Edited")).toBeDefined();

    await userEvent.click(button("Undo"));

    expect(readFields()).toEqual([email.to, email.subject, email.body]);
    expect(screen.queryByText("Edited")).toBeNull();
  });

  it("is over when the user types the draft of the agent again", async () => {
    openDraft(message);

    await userEvent.type(field("Body"), "!");
    expect(screen.getByText("Edited")).toBeDefined();

    await userEvent.type(field("Body"), "{backspace}");
    expect(screen.queryByText("Edited")).toBeNull();
  });
});

describe("a new draft from the agent", () => {
  it.each([
    { to: "ana@example.com" },
    { subject: "Launch notes, final" },
    { body: "Hi Tomas, here is a shorter one." },
  ])("replaces what the user edited: %o", async (changes) => {
    const { send } = openDraft(email);
    await rewrite("Body", "My own words");

    const next = { ...email, ...changes };
    send(next);

    expect(readFields()).toEqual([next.to, next.subject, next.body]);
    expect(screen.queryByText("Edited")).toBeNull();
  });

  it("leaves the edit alone when only the question changes", async () => {
    const { send } = openDraft(email);
    await rewrite("Body", "My own words");

    send({ ...email, title: "Send it now?" });

    expect(screen.getByRole("heading").textContent).toBe("Send it now?");
    expect(field("Body").value).toBe("My own words");
  });
});

describe("a missing body", () => {
  it("shows a placeholder until it arrives", () => {
    const { sendBody } = openWithoutBody();

    expect(screen.getByLabelText("Loading").getAttribute("aria-busy")).toBe("true");
    expect(screen.queryByRole("button")).toBeNull();

    sendBody("Hi Tomas");

    expect(field("Body").value).toBe("Hi Tomas");
    expect(button("Send")).toBeDefined();
  });

  it("makes the block invalid when it never arrives", () => {
    const { endStream } = openWithoutBody();
    endStream();

    expect(screen.getByText("This block can't be shown.")).toBeDefined();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
