import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { approvalDefinition } from "@cuikit/registry/approval.schema";
import { artifactDefinition } from "@cuikit/registry/artifact.schema";
import { connectDefinition } from "@cuikit/registry/connect.schema";
import { draftDefinition } from "@cuikit/registry/draft.schema";
import { describe, expect, it } from "vitest";

import { listBlocks } from "../../../scripts/build-block-css.ts";
import { DEFINITION } from "../../../scripts/definition.ts";

const dist = resolve(import.meta.dirname, "../dist");
const registry = resolve(import.meta.dirname, "../../../registry");

const PNG_RGB_WITHOUT_ALPHA = 2;

const toFile = (path: string) => join(dist, path, "index.html");
const readPage = (path: string) =>
  new DOMParser().parseFromString(readFileSync(toFile(path), "utf8"), "text/html");

const readTexts = (root: ParentNode, selector: string) =>
  [...root.querySelectorAll(selector)].map((element) => element.textContent.trim());

const groups = [...readPage("/what-is-cui/").querySelectorAll("nav section")].map((section) => ({
  title: section.querySelector("h2")?.textContent,
  links: [...section.querySelectorAll("a")].map((link) => ({
    label: link.textContent.trim(),
    path: link.getAttribute("href") ?? "",
  })),
}));

const paths = ["/", ...groups.flatMap(({ links }) => links.map(({ path }) => path))];

describe("the contents", () => {
  it("list the documentation pages in order", () => {
    expect(groups.map(({ title, links }) => [title, links.map(({ label }) => label)])).toEqual([
      ["Introduction", ["What is CUI", "Install", "Theming"]],
      ["Blocks", expect.arrayContaining(["Approval", "Artifact", "Connect", "Draft"])],
      ["Adapters", ["A2UI", "json-render"]],
    ]);
  });

  it("list exactly the blocks of the registry", () => {
    const blocks = groups.find(({ title }) => title === "Blocks");

    expect(blocks?.links.map(({ path }) => path)).toEqual(
      listBlocks(registry).map((block) => `/blocks/${block}/`),
    );
  });

  it.each(groups.flatMap(({ links }) => links))("have a page for $label", ({ path }) => {
    expect(existsSync(toFile(path))).toBe(true);
    expect(readPage(path).querySelector('nav a[aria-current="page"]')?.getAttribute("href")).toBe(
      path,
    );
  });
});

describe.each(paths)("the way to the next page on %s", (path) => {
  const page = readPage(path);

  const readScript = (script: HTMLScriptElement) => {
    const source = script.getAttribute("src");
    return source === null ? script.textContent : readFileSync(join(dist, source), "utf8");
  };

  it("does not wait for a stylesheet", () => {
    expect(page.querySelectorAll('link[rel~="stylesheet"]')).toHaveLength(0);
    expect(page.querySelectorAll("head style").length).toBeGreaterThan(0);
  });

  it("has the script that fetches the pages of visible links", () => {
    const scripts = [...page.querySelectorAll<HTMLScriptElement>('script[type="module"]')];

    expect(scripts.map(readScript)).toContainEqual(expect.stringContaining("astroPrefetch"));
  });

  it("draws the page of a link in advance only when the pointer is on it", () => {
    const rules = [...page.querySelectorAll('head script[type="speculationrules"]')];

    expect(rules.map((script): unknown => JSON.parse(script.textContent))).toEqual([
      { prerender: [{ where: { href_matches: "/*" }, eagerness: "moderate" }] },
    ]);
  });
});

describe("the change to the next page", () => {
  const readStyles = (path: string) => readTexts(readPage(path), "style").join("\n");

  it.each(paths)("is a view transition on %s", (path) => {
    expect(readStyles(path)).toMatch(/@view-transition\s*\{\s*navigation:\s*auto/);
  });

  it.each(paths)("is instant with reduced motion on %s", (path) => {
    expect(readStyles(path)).toMatch(
      /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{\s*@view-transition\s*\{\s*navigation:\s*none/,
    );
  });

  it.each(paths.filter((path) => path !== "/"))("keeps the contents in place on %s", (path) => {
    expect(readPage(path).querySelectorAll("header.sidebar")).toHaveLength(1);
    expect(readStyles(path)).toMatch(/\.sidebar\s*\{[^}]*view-transition-name:\s*sidebar/);
  });
});

describe("the mark", () => {
  it.each(paths)("is named by its text and hides its drawing on %s", (path) => {
    const link = readPage(path).querySelector('header a[href="/"]');

    expect(link?.textContent.trim()).toBe("CUI");
    expect(link?.hasAttribute("aria-label")).toBe(false);
    expect(link?.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  });

  it.each(paths)("is the lockup with the orange pill on %s", (path) => {
    const drawing = readPage(path).querySelector('header a[href="/"] svg');

    expect(drawing?.getAttribute("viewBox")).toBe("0 -721 3321 732");
    expect(drawing?.querySelectorAll("circle")).toHaveLength(2);
    expect(drawing?.querySelector("rect[rx]")?.getAttribute("fill")).toBe("#ff5800");
  });

  it("has a favicon with an orange pill and a rule for dark tabs", () => {
    const favicon = readFileSync(join(dist, "favicon.svg"), "utf8");

    expect(favicon).toMatch(/<rect[^>]* rx="7"[^>]* fill="#ff5800"/);
    expect(favicon).toMatch(
      /@media \(prefers-color-scheme: dark\)\s*\{\s*circle\s*\{\s*fill:\s*#fcfcfc/,
    );
  });

  it.each(paths)("has a home screen icon on %s", (path) => {
    const link = readPage(path).querySelector('head link[rel="apple-touch-icon"]');

    expect(link?.getAttribute("href")).toBe("/apple-touch-icon.png");
  });

  it("has a home screen icon of 180 by 180 pixels without transparency", () => {
    const icon = readFileSync(join(dist, "apple-touch-icon.png"));
    const [width, height, colorType] = [
      icon.readUInt32BE(16),
      icon.readUInt32BE(20),
      icon.readUInt8(25),
    ];

    expect({ width, height, colorType }).toEqual({
      width: 180,
      height: 180,
      colorType: PNG_RGB_WITHOUT_ALPHA,
    });
  });
});

it.each(["/", "/what-is-cui/"])("has the definition word for word on %s", (path) => {
  expect(readTexts(readPage(path), "main p")).toContain(DEFINITION);
});

describe("the home page", () => {
  const page = readPage("/");

  it("has the install command", () => {
    expect(readTexts(page, "main code")).toContain("npx @cuikit/cli add approval");
  });

  it.each(["/install/", "/blocks/approval/"])("links to %s", (path) => {
    expect(page.querySelector(`main a[href="${path}"]`)).not.toBeNull();
    expect(existsSync(toFile(path))).toBe(true);
  });

  it("links to the documentation, the blocks, and the repository in its header", () => {
    const links = [...page.querySelectorAll("header nav a")];

    expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Docs", "/what-is-cui/"],
      ["Blocks", "/blocks/approval/"],
      ["GitHub", "https://github.com/sht02048/cui"],
    ]);
  });
});

describe("the approval page", () => {
  const page = readPage("/blocks/approval/");

  it("starts with the name and what the block does", () => {
    expect(readTexts(page, "main h1")).toEqual([approvalDefinition.name]);
    expect(readTexts(page, "main h1 + p")).toEqual([approvalDefinition.guide.does]);
  });

  it("has every prop with its description", () => {
    const shape = Object.entries(approvalDefinition.props.shape);

    expect(readTexts(page, "tbody th code")).toEqual(shape.map(([name]) => name));
    expect(readTexts(page, "tbody td:last-child")).toEqual(
      shape.map(([, schema]) => schema.description?.replaceAll("`", "")),
    );
  });

  it("has the type and the default of a prop", () => {
    const tone = [...page.querySelectorAll("tbody tr")].find(
      (row) => row.querySelector("th code")?.textContent === "tone",
    );

    expect(tone && readTexts(tone, "td").slice(0, 2)).toEqual([
      '"default" | "danger"',
      '"default"',
    ]);
  });

  it("has the four lines of the guide", () => {
    const { does, useWhen, avoidWhen, emits } = approvalDefinition.guide;

    expect(readTexts(page, ".guide dt")).toEqual(["does", "useWhen", "avoidWhen", "emits"]);
    expect(readTexts(page, ".guide dd")).toEqual(
      [does, useWhen, avoidWhen, emits].map((line) => line.replaceAll("`", "")),
    );
  });

  it("has every event", () => {
    expect(readTexts(page, ".events li")).toEqual(approvalDefinition.events);
  });
});

describe.each([
  { path: "/blocks/artifact/", definition: artifactDefinition },
  { path: "/blocks/connect/", definition: connectDefinition },
  { path: "/blocks/draft/", definition: draftDefinition },
])("the page $path", ({ path, definition }) => {
  const page = readPage(path);

  it("starts with the name and what the block does", () => {
    expect(readTexts(page, "main h1")).toEqual([definition.name]);
    expect(readTexts(page, "main h1 + p")).toEqual([definition.guide.does]);
  });

  it("has every prop and event", () => {
    const names = readTexts(page, "tbody th code").filter((name) => !name.includes("[]."));

    expect(names).toEqual(Object.keys(definition.props.shape));
    expect(readTexts(page, ".events li")).toEqual(definition.events);
  });
});

it("has a row for every field of an item on the artifact page", () => {
  const fields = Object.keys(artifactDefinition.props.shape.items.element.shape);

  expect(readTexts(readPage("/blocks/artifact/"), "tbody th code")).toEqual([
    "items",
    ...fields.map((field) => `items[].${field}`),
    "status",
    "superseded",
  ]);
});

describe("the slots on the theming page", () => {
  const codes = readTexts(readPage("/theming/"), "main td code");

  const readSlots = (block: string) => {
    const folder = join(registry, block);
    const views = readdirSync(folder).filter((file) => file.endsWith(".tsx"));
    const source = views.map((file) => readFileSync(join(folder, file), "utf8")).join("\n");
    return [...source.matchAll(/data-cui-slot="([^"]+)"/g)].map(([, slot = ""]) => slot);
  };

  it.each(listBlocks(registry))("are exactly those of the %s block", (block) => {
    const listed = codes.filter((code) => code === block || code.startsWith(`${block}-`));

    expect(readSlots(block)).toContain(block);
    expect(new Set(listed)).toEqual(new Set(readSlots(block)));
  });
});

describe("the notes for host developers", () => {
  it.each([
    { path: "/blocks/connect/", words: ["iconUrl", "Content Security Policy"] },
    { path: "/blocks/draft/", words: ["Edited · Undo", "brings the draft back"] },
    { path: "/blocks/artifact/", words: ["url", "check it before you open it"] },
    { path: "/adapters/a2ui/", words: ["VALIDATION_FAILED", "RENDER_FAILED"] },
    { path: "/adapters/a2ui/", words: ["updateComponents", "rejects a whole"] },
    { path: "/adapters/json-render/", words: ["catalog.validate()", "0.24"] },
    { path: "/adapters/json-render/", words: ["start with an empty spec", "elements"] },
  ])("say $words in one paragraph on $path", ({ path, words }) => {
    const paragraphs = readTexts(readPage(path), "main p");

    expect(
      paragraphs.filter((paragraph) => words.every((word) => paragraph.includes(word))),
    ).not.toEqual([]);
  });

  it.each(["/adapters/a2ui/", "/adapters/json-render/"])(
    "explain the block states, onError, and a block of your own on %s",
    (path) => {
      const page = readPage(path);

      expect(readTexts(page, "main td code")).toEqual(
        expect.arrayContaining(["streaming", "ready", "invalid"]),
      );
      expect(readTexts(page, "main p code")).toEqual(
        expect.arrayContaining(["{ block, id, issues }", "defineBlock", "implementBlock"]),
      );
    },
  );
});

describe.each([
  "/install/",
  "/theming/",
  "/adapters/a2ui/",
  "/adapters/json-render/",
  "/blocks/draft/",
])("the code blocks on %s", (path) => {
  const codes = [...readPage(path).querySelectorAll(".document pre")];

  it("each have a label and a copy button with its name", () => {
    const names = codes.map((code) => {
      const block = code.closest(".code-block");
      return {
        label: block?.querySelector(".code-block-label")?.textContent ?? "",
        button: block?.querySelector("button")?.getAttribute("aria-label"),
      };
    });

    expect(names).not.toEqual([]);
    expect(names.filter(({ label }) => label === "")).toEqual([]);
    expect(names.filter(({ label, button }) => button !== `Copy ${label}`)).toEqual([]);
  });

  it("are colored in the build", () => {
    const plain = codes.filter((code) => code.querySelector('span[style*="color:"]') === null);

    expect(plain).toEqual([]);
  });
});

describe("the install page", () => {
  const page = readPage("/install/");

  it("says that CUI is a pre-release before the first code block", () => {
    const [first] = page.querySelectorAll('[role="note"], .code-block');

    expect(first?.textContent).toContain("Pre-release.");
    expect(first?.querySelector("a")?.getAttribute("href")).toBe("#before-the-first-release");
  });

  it("has a tab for each package manager and shows npm without a script", () => {
    const tabs = [...page.querySelectorAll('[role="tab"]')];
    const shown = [...page.querySelectorAll('[role="tabpanel"]:not([hidden])')];

    const managers = ["npm", "pnpm", "yarn", "bun"];

    expect(tabs.map((tab) => tab.textContent.trim())).toEqual([...managers, ...managers]);
    expect(shown.map((panel) => panel.querySelector("code")?.textContent)).toEqual([
      "npx @cuikit/cli add approval",
      expect.stringMatching(/^npm install /),
    ]);
  });

  it("has three steps", () => {
    expect(readTexts(page, "ol.steps > li > h3")).toEqual([
      "Build the packages",
      "Install them in your app",
      "Copy a block",
    ]);
  });

  it.each([
    { manager: "pnpm", file: "pnpm-workspace.yaml" },
    { manager: "yarn", file: "package.json" },
    { manager: "bun", file: "package.json" },
  ])("points $manager at the core package in $file before the command", ({ manager, file }) => {
    const panel = page.querySelector(`#install-packages-${manager}`);

    expect(panel && readTexts(panel, ".code-block-label")).toEqual([file, "Terminal"]);
    expect(panel?.querySelector("pre code")?.textContent).toContain("cuikit-core-0.0.0.tgz");
  });

  it("draws the keys of a file in bold, quoted or not", () => {
    const keys = page.querySelectorAll(
      '#install-packages-pnpm [data-language="yaml"] span[style*="font-weight:600"]',
    );

    expect([...keys].map((key) => key.textContent.trim())).toEqual(["overrides", '"@cuikit/core"']);
  });
});
