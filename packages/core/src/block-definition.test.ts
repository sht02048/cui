import { describe, expect, expectTypeOf, it } from "vitest";
import { z } from "zod";

import { type BlockGuide, defineBlock, implementBlock, toBlockDescription } from "./index.js";

const guide: BlockGuide = {
  does: "Shows a notice.",
  useWhen: "The user needs to know something.",
  avoidWhen: "When the user must answer, use an approval instead.",
  emits: "nothing.",
};

const defineNotice = ({ guide: changes = {}, title = "Saved" }: NoticeChanges) =>
  defineBlock({
    name: "Notice",
    guide: { ...guide, ...changes },
    props: z.object({ title: z.string().min(1) }),
    events: [],
    bindableProps: [],
    requiredForRender: ["title"],
    example: { title },
  });

interface NoticeChanges {
  guide?: Partial<BlockGuide>;
  title?: string;
}

describe("defineBlock", () => {
  it("accepts a full guide and a valid example", () => {
    expect(defineNotice({}).guide).toEqual(guide);
  });

  it.each(["does", "useWhen", "avoidWhen", "emits"])("rejects a blank guide.%s", (field) => {
    expect(() => defineNotice({ guide: { [field]: "" } })).toThrow(`guide.${field}`);
    expect(() => defineNotice({ guide: { [field]: " \n" } })).toThrow(`guide.${field}`);
  });

  it("rejects an example that does not match the props", () => {
    expect(() => defineNotice({ title: "" })).toThrow("Invalid definition of Notice: `example`");
  });
});

describe("a block whose event carries a value", () => {
  const reply = defineBlock({
    name: "Reply",
    guide: { ...guide, emits: "`send` with the edited text, or `dismiss`." },
    props: z.object({ text: z.string() }),
    events: ["send", "dismiss"],
    eventValues: {
      send: z.object({ text: z.string().describe("The text after the user's edits.") }),
    },
    bindableProps: [],
    requiredForRender: ["text"],
    example: { text: "Thanks!" },
  });

  it("describes the value to the agent", () => {
    const description = toBlockDescription(reply);

    expect(description).toContain("Emits `send` with the edited text, or `dismiss`.");
    expect(description).toContain("Value of `send` as JSON Schema: ");
    expect(description).toContain('"description":"The text after the user\'s edits."');
    expect(description).not.toContain("Value of `dismiss`");
  });

  it("takes a value only for the event that has one", () => {
    const { Component } = implementBlock(reply, () => null);

    expectTypeOf<Parameters<Parameters<typeof Component>[0]["emit"]>>().toEqualTypeOf<
      [event: "send", value: { text: string }] | [event: "dismiss"]
    >();
  });

  it("rejects a value for an event that is not listed", () => {
    expect(() =>
      defineBlock({
        ...reply,
        events: ["dismiss"],
        eventValues: { ...reply.eventValues, dismiss: z.string() },
      }),
    ).toThrow("Invalid definition of Reply: `eventValues.send` is not in `events`.");
  });

  it("rejects a value that has no JSON Schema", () => {
    expect(() => defineBlock({ ...reply, eventValues: { send: z.date() } })).toThrow(
      "Invalid definition of Reply: `eventValues.send` has no JSON Schema",
    );
  });
});

it("describes a block with a plain event list by its guide alone", () => {
  const definition = defineBlock({
    ...defineNotice({ guide: { emits: "`dismiss`." } }),
    events: ["dismiss"],
  });

  expect(definition.events).toEqual(["dismiss"]);
  expect(toBlockDescription(definition)).toMatch(/Emits `dismiss`\.$/);
});
