import { describe, expect, it } from "vitest";

import { blocks } from "./blocks.js";
import { CASES_DIRECTORY, loadCases, parseCase } from "./eval-case.js";

const definitions = new Map(blocks.map((block) => [block.name, block]));

function fillIn(expected: unknown, example: unknown): unknown {
  if (Array.isArray(expected)) {
    const examples: readonly unknown[] = Array.isArray(example) ? example : [];
    return expected.map((value) => fillIn(value, examples[0]));
  }
  if (typeof expected !== "object" || expected === null) {
    return expected;
  }
  const defaults = new Map(Object.entries(example ?? {}));
  const values = Object.entries(expected).map(([name, value]) => [
    name,
    fillIn(value, defaults.get(name)),
  ]);
  return { ...Object.fromEntries(defaults), ...Object.fromEntries(values) };
}

describe("the case files", () => {
  const cases = loadCases(CASES_DIRECTORY);

  it("cover a required block, a forbidden block, and no UI", () => {
    expect(cases.length).toBeGreaterThanOrEqual(6);
    expect(cases.some(({ requiredBlocks }) => requiredBlocks.length > 0)).toBe(true);
    expect(cases.some(({ forbiddenBlocks }) => forbiddenBlocks.length > 0)).toBe(true);
    expect(cases.some(({ noUi }) => noUi)).toBe(true);
  });

  it.each(cases)("$name names blocks and props that exist", (evalCase) => {
    const { requiredBlocks, forbiddenBlocks } = evalCase;
    const names = [...requiredBlocks.map(({ name }) => name), ...forbiddenBlocks];

    expect(names.filter((name) => !definitions.has(name))).toEqual([]);
    for (const { name, props } of requiredBlocks) {
      const definition = definitions.get(name);
      const sent = definition?.props.parse(fillIn(props, definition.example));

      expect(sent).toMatchObject(props);
    }
  });
});

describe("the case format", () => {
  const valid = {
    description: "A greeting.",
    renderers: ["a2ui", "json-render"],
    conversation: [{ role: "user", content: "Hi" }],
    noUi: true,
  };
  const approval = { name: "Approval" };

  it("fills in the expectations that a file leaves out", () => {
    expect(parseCase("greeting", JSON.stringify(valid))).toEqual({
      ...valid,
      name: "greeting",
      requiredBlocks: [],
      forbiddenBlocks: [],
    });
  });

  it.each([
    ["an unknown renderer", { renderers: ["html"] }],
    ["no renderer", { renderers: [] }],
    ["an unknown field", { mustShow: ["Approval"] }],
    ["an empty conversation", { conversation: [] }],
    [
      "a conversation that starts with the agent",
      {
        conversation: [
          { role: "assistant", content: "Hi" },
          { role: "user", content: "Hi" },
        ],
      },
    ],
    [
      "a conversation that ends with the agent",
      {
        conversation: [
          { role: "user", content: "Hi" },
          { role: "assistant", content: "Hi" },
        ],
      },
    ],
    ["no expectation", { noUi: false }],
    ["a required block in a case without UI", { requiredBlocks: [approval] }],
    [
      "a block that is required and forbidden",
      {
        noUi: false,
        requiredBlocks: [approval],
        forbiddenBlocks: ["Approval"],
      },
    ],
  ])("rejects %s", (_, change) => {
    expect(() => parseCase("bad", JSON.stringify({ ...valid, ...change }))).toThrow(
      "Invalid case bad",
    );
  });

  it("names the file that is not JSON", () => {
    expect(() => parseCase("bad", "{")).toThrow("Invalid case bad");
  });
});
