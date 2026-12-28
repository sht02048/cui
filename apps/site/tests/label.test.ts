import { describe, expect, it } from "vitest";

import { labelCode } from "../src/code-block/label.ts";

describe("the label of a code block", () => {
  it.each([
    ["sh", "Terminal"],
    ["ts", "TypeScript"],
    ["tsx", "TypeScript"],
    ["json", "JSON"],
    ["yaml", "YAML"],
  ])("comes from the language %s", (language, label) => {
    expect(labelCode(language)).toBe(label);
  });

  it("is the title when the block has one", () => {
    expect(labelCode("yaml", 'title="pnpm-workspace.yaml"')).toBe("pnpm-workspace.yaml");
  });

  it("is required", () => {
    expect(() => labelCode("plaintext")).toThrow("no label");
  });
});
