import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const DEFINITION =
  "CUI is a library of chat UI blocks that AI agents send: one block per moment in a conversation, rendered the same in A2UI and json-render.";

const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");

it("has the definition of CUI once, word for word", () => {
  expect(readme.split("\n").filter((line) => line.includes(DEFINITION))).toEqual([DEFINITION]);
});
