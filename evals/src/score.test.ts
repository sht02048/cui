import { describe, expect, it } from "vitest";

import { findFailures } from "./score.js";

const expected = {
  requiredBlocks: [{ name: "Artifact", props: { items: [{ format: "pdf" }] } }],
  forbiddenBlocks: [],
  noUi: false,
};
const failuresOf = (props: Record<string, unknown>) =>
  findFailures(expected, { kind: "ui", blocks: [{ name: "Artifact", props }] });

const pdf = { title: "Launch notes.pdf", format: "pdf" };
const page = { title: "Launch page", format: "page" };

describe("a required prop with a list of objects", () => {
  it.each([
    { answer: "the item with other fields", items: [pdf] },
    { answer: "more items after it", items: [pdf, page] },
  ])("accepts $answer", ({ items }) => {
    expect(failuresOf({ items })).toEqual([]);
  });

  it.each([
    { answer: "another format", items: [page] },
    { answer: "the item in another place", items: [page, pdf] },
    { answer: "no items", items: [] },
    { answer: "something that is not a list", items: "pdf" },
  ])("does not accept $answer", ({ items }) => {
    expect(failuresOf({ items })).toEqual([
      expect.stringContaining('does not have the props {"items":[{"format":"pdf"}]}'),
    ]);
  });
});
