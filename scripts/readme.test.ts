import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

import { DEFINITION } from "./definition.ts";

const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");

it("has the definition of CUI once, word for word", () => {
  expect(readme.split("\n").filter((line) => line.includes(DEFINITION))).toEqual([DEFINITION]);
});
