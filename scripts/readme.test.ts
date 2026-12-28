import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { DEFINITION } from "./definition.ts";

const root = new URL("../", import.meta.url);
const readme = readFileSync(new URL("README.md", root), "utf8");
const contributing = readFileSync(new URL("CONTRIBUTING.md", root), "utf8");

const targets = [...readme.matchAll(/\]\(([^)\s]+)\)|(?:href|src|srcset)="([^"]+)"/g)].map(
  ([, link, attribute]) => link ?? attribute ?? "",
);
const otherSites = new Set(["a2ui.org", "json-render.dev"]);
const siteLinks = targets.filter(
  (target) => /^https?:/.test(target) && !otherSites.has(new URL(target).hostname),
);
const repositoryFiles = [...new Set(targets.filter((target) => !/^(?:https?:|#)/.test(target)))];

it("has the definition of CUI once, word for word", () => {
  expect(readme.split("\n").filter((line) => line.includes(DEFINITION))).toEqual([DEFINITION]);
});

describe("the files in the repository that it points to", () => {
  it("include the logo, the picture, and the documents", () => {
    expect(repositoryFiles).toEqual(
      expect.arrayContaining([
        "brand/lockup.svg",
        "brand/lockup-dark.svg",
        ".github/assets/approval-chat.png",
        "CONTRIBUTING.md",
        "LICENSE",
        "registry",
      ]),
    );
  });

  it.each(repositoryFiles)("include %s, which exists", (path) => {
    expect(existsSync(new URL(path, root))).toBe(true);
  });
});

it("says that CUI is a pre-release before the first install command", () => {
  const warning = readme.indexOf("Pre-release");

  expect(warning).toBeGreaterThan(-1);
  expect(readme.indexOf("npx @cuikit/cli")).toBeGreaterThan(warning);
});

it("links to the site at its current address, as the contributing guide does", () => {
  expect(readme).not.toContain("cui-lilac.vercel.app");
  expect(contributing).not.toContain("cui-lilac.vercel.app");
  expect(siteLinks).not.toEqual([]);
  expect(siteLinks.filter((link) => !link.startsWith("https://cui.minsug.me/"))).toEqual([]);
});
