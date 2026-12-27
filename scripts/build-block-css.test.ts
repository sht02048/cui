import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { buildBlockCss, listBlocks, writeBlockCss } from "./build-block-css.ts";
import { findCssProblems, TOKENS } from "./find-css-problems.ts";

const registry = resolve(import.meta.dirname, "../registry");
const read = (name: string) => readFileSync(join(registry, name, `${name}.css`), "utf8");
const topLevelRules = (css: string) => css.split("\n").filter((line) => /^[^\s}]/.test(line));

const readPairs = (css: string, pattern: RegExp) =>
  [...css.matchAll(pattern)].map(([, name = "", value = ""]) => ({ name, value }));
const readDeclarations = (css: string) =>
  new Map(readPairs(css, /(--cui-[\w-]+):\s*([^;]+);/g).map(({ name, value }) => [name, value]));
const readDefaults = (css: string) => readPairs(css, /var\((--cui-[\w-]+), ([^)]+)\)/g);

it("finds the blocks and not the optional CSS files", () => {
  expect(listBlocks(registry)).toEqual(["approval", "artifact", "connect", "draft"]);
});

describe.each(listBlocks(registry))("the built CSS of %s", (block) => {
  const { plain, layered } = buildBlockCss(`${block}.css`, read(block));

  it("starts every rule of the plain file with `:where(`, except for motion", () => {
    const motion = ["@media (prefers-reduced-motion: no-preference) {", `@keyframes cui-${block}-`];

    expect(topLevelRules(plain)).not.toEqual([]);
    expect(
      topLevelRules(plain).filter(
        (line) => ![":where(", ...motion].some((start) => line.startsWith(start)),
      ),
    ).toEqual([]);
  });

  it("puts the same rules in `@layer cui` in the other file", () => {
    const [opening, ...body] = layered.trimEnd().split("\n");

    expect(opening).toBe("@layer cui {");
    expect(body.pop()).toBe("}");
    expect(body.map((line) => line.replace(/^ {2}/, "")).join("\n")).toBe(plain.trimEnd());
  });

  it("keeps to the style contract in both files", () => {
    expect(findCssProblems(plain)).toEqual([]);
    expect(findCssProblems(layered)).toEqual([]);
  });
});

describe("the built CSS of the approval", () => {
  const { plain } = buildBlockCss("approval.css", read("approval"));
  const readRule = (part: string) =>
    plain.split("\n\n").find((rule) => rule.split("{")[0]?.includes(part));

  it("gives the approve button the destructive colors when the tone is `danger`", () => {
    const rule = readRule('[data-cui-tone="danger"] [data-cui-slot="approval-approve"]');

    expect(rule).toContain("background-color: var(--cui-destructive, ");
    expect(rule).toContain("  color: var(--cui-destructive-foreground, ");
  });

  it("shrinks only an approval that is no longer pending", () => {
    const record = '[data-cui-status]:not([data-cui-status="pending"])';

    expect(readRule(`:where([data-cui-slot="approval"]${record})`)).toContain(
      "border-radius: var(--cui-radius-control, ",
    );
    expect(readRule(`${record} [data-cui-slot="approval-description"]`)).toContain("display: none");
    expect(readRule(`${record} [data-cui-slot="approval-title"]`)).toContain(
      "text-overflow: ellipsis",
    );
  });

  it("leaves the parts in the order of the page, which is the focus order", () => {
    expect(plain).not.toMatch(/\border:/);
  });

  it.each(["approve", "decline"])("outlines the focused %s button with the ring", (button) => {
    expect(readRule(`[data-cui-slot="approval-${button}"]:focus-visible`)).toMatch(
      /outline: 2px solid var\(--cui-ring, /,
    );
  });
});

describe("the built CSS of the connect block", () => {
  const { plain } = buildBlockCss("connect.css", read("connect"));

  it("spins only for users who did not ask for less motion", () => {
    const [before = "", after = ""] = plain.split("@media (prefers-reduced-motion: no-preference)");

    expect(before).not.toContain("animation");
    expect(after).toContain("animation: ");
  });

  it("leaves the parts in the order of the page, which is the focus order", () => {
    expect(plain).not.toMatch(/\border:/);
  });
});

describe("the style check", () => {
  const color = "color: var(--cui-foreground, #111)";

  it.each([
    { problem: "a bare selector", css: `[data-cui-slot="a"] { ${color} }`, message: "`:where()`" },
    {
      problem: "a pseudo-element",
      css: `:where([data-cui-slot="a"])::before { ${color} }`,
      message: "`:where()`",
    },
    { problem: "a class", css: `:where(.a) { ${color} }`, message: "`data-cui-*`" },
    { problem: "an element", css: `:where(button) { ${color} }`, message: "`data-cui-*`" },
    { problem: "a hex color", css: ":where([data-cui-slot]) { color: #111 }", message: "A color" },
    {
      problem: "a named color next to a token",
      css: ":where([data-cui-slot]) { background: linear-gradient(red, var(--cui-muted, #eee)) }",
      message: "A color",
    },
    {
      problem: "a named color mixed with a token",
      css: ":where([data-cui-slot]) { color: color-mix(in srgb, var(--cui-muted, #eee), black) }",
      message: "A color",
    },
    {
      problem: "a named color in a property that Lightning CSS does not parse",
      css: ":where([data-cui-slot]) { scrollbar-color: red blue }",
      message: "A color",
    },
    {
      problem: "light-dark() around tokens",
      css: ":where([data-cui-slot]) { color: light-dark(var(--cui-muted, #eee), var(--cui-ring, #111)) }",
      message: "`light-dark(`",
    },
    {
      problem: "light-dark() in a default",
      css: ":where([data-cui-slot]) { color: var(--cui-muted, light-dark(#eee, #111)) }",
      message: "`light-dark(`",
    },
    {
      problem: "another variable in a default",
      css: ":where([data-cui-slot]) { color: var(--cui-ring, var(--primary, #111)) }",
      message: "another variable",
    },
    {
      problem: "a token without a default",
      css: ":where([data-cui-slot]) { color: var(--cui-ring) }",
      message: "no default",
    },
    {
      problem: "a shadcn token",
      css: ":where([data-cui-slot]) { color: var(--primary, #111) }",
      message: "`--primary` is not",
    },
    {
      problem: "the radius token that surfaces and controls used to share",
      css: ":where([data-cui-slot]) { border-radius: var(--cui-radius, 0.5rem) }",
      message: "`--cui-radius` is not",
    },
    {
      problem: "a declared token",
      css: ":where([data-cui-slot]) { --cui-ring: #111 }",
      message: "`--cui-ring` is declared",
    },
    {
      problem: "prefers-color-scheme",
      css: `@media (prefers-color-scheme: dark) { :where([data-cui-slot]) { ${color} } }`,
      message: "`prefers-color-scheme`",
    },
  ])("rejects $problem", ({ css, message }) => {
    expect(findCssProblems(css).join("\n")).toContain(message);
  });
});

describe("the tokens", () => {
  it("have separate corners for surfaces and controls, and five spacing steps", () => {
    expect(TOKENS).toEqual(
      expect.arrayContaining(["--cui-radius-surface", "--cui-radius-control", "--cui-space-5"]),
    );
    expect(TOKENS).not.toContain("--cui-radius");
  });
});

describe("the default values", () => {
  const [light = "", dark = ""] = read("theme").split(".dark,");
  const lightValues = readDeclarations(light);

  it("are set for every token in the light theme", () => {
    expect([...lightValues.keys()]).toEqual(TOKENS);
  });

  it("have a dark value for every color", () => {
    const colors = TOKENS.filter((token) => lightValues.get(token)?.startsWith("#"));

    expect([...readDeclarations(dark).keys()]).toEqual(colors);
  });

  it.each([...listBlocks(registry), "a2ui-bridge"])("in %s match the light theme", (name) => {
    const defaults = readDefaults(read(name));

    expect(defaults).not.toEqual([]);
    expect(defaults.filter(({ name: token, value }) => lightValues.get(token) !== value)).toEqual(
      [],
    );
  });
});

describe("the build", () => {
  let directory: string;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), "build-block-css-"));
  });

  afterEach(() => {
    rmSync(directory, { recursive: true, force: true });
  });

  it("writes two readable files for each block and nothing for the optional files", () => {
    for (const [name, files] of [
      ["notice", ["notice.schema.ts", "notice.css"]],
      ["theme", ["theme.css"]],
    ] as const) {
      mkdirSync(join(directory, name));
      for (const file of files) {
        writeFileSync(join(directory, name, file), ":where([data-cui-slot]) {\n  margin: 0;\n}\n");
      }
    }

    expect(writeBlockCss(directory)).toEqual([
      join(directory, "dist/notice/notice.css"),
      join(directory, "dist/notice/notice.layer.css"),
    ]);
    expect(readFileSync(join(directory, "dist/notice/notice.layer.css"), "utf8")).toBe(
      "@layer cui {\n  :where([data-cui-slot]) {\n    margin: 0;\n  }\n}\n",
    );
  });
});
