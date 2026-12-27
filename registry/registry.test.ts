import { type BlockDefinition, defineBlock } from "@cuikit/core";
import { describe, expect, it, vi } from "vitest";

import blockList from "./registry.json" with { type: "json" };

const rejectReact = vi.hoisted(() => () => {
  throw new Error("A block schema file must not import React.");
});
vi.mock("react", rejectReact);
vi.mock("react/jsx-runtime", rejectReact);

const files = Object.keys(import.meta.glob("./*/*")).map((path) => path.split("/").slice(1));
const blocks = [
  ...new Set(files.filter(([, name]) => !name?.endsWith(".css")).map(([block = ""]) => block)),
];
const schemaFiles = import.meta.glob<Record<string, BlockDefinition>>("./*/*.schema.ts", {
  eager: true,
});

it("finds the approval block", () => {
  expect(blocks).toContain("approval");
});

it.each(["connect", "draft"] as const)(
  "lists the schema, view, and CSS files of the %s block",
  (block) => {
    expect(blocks).toContain(block);
    expect(blockList[block]).toEqual([`${block}.schema.ts`, `${block}.tsx`, `${block}.css`]);
  },
);

it("lists the artifact block with its table of formats", () => {
  expect(blocks).toContain("artifact");
  expect(blockList.artifact).toEqual([
    "artifact.schema.ts",
    "artifact-formats.ts",
    "artifact.tsx",
    "artifact.css",
  ]);
});

it.each(["theme", "a2ui-bridge"])("has the optional CSS file %s", (name) => {
  expect(files).toContainEqual([name, `${name}.css`]);
  expect(blocks).not.toContain(name);
});

it("lists every folder and file in registry.json for the CLI", () => {
  const listed = Object.entries(blockList).flatMap(([folder, names]) =>
    names.map((name) => `${folder}/${name}`),
  );

  expect(listed.toSorted()).toEqual(files.map((path) => path.join("/")).toSorted());
});

describe.each(blocks)("the %s block", (block) => {
  it("has a schema file, a view file, and a CSS file", () => {
    const names = files.filter(([directory]) => directory === block).map(([, name]) => name);

    expect(names).toEqual(
      expect.arrayContaining([`${block}.schema.ts`, `${block}.tsx`, `${block}.css`]),
    );
  });

  it("has one definition with a full guide and a valid example", () => {
    const definitions = Object.values(schemaFiles[`./${block}/${block}.schema.ts`] ?? {});

    expect(definitions).toHaveLength(1);
    for (const definition of definitions) {
      expect(() => defineBlock(definition)).not.toThrow();
    }
  });
});
