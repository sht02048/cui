import { injectBasicCatalogStyles } from "@a2ui/web_core/catalogs/basic/v1";
import bridge from "@cuikit/registry/a2ui-bridge.css?raw";
import theme from "@cuikit/registry/theme.css?raw";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const root = document.documentElement;
const readStyle = (name: string) => getComputedStyle(root).getPropertyValue(name);

beforeEach(() => {
  injectBasicCatalogStyles();
  for (const css of [theme, bridge]) {
    const style = document.createElement("style");
    style.textContent = css;
    document.head.append(style);
  }
});

afterEach(() => {
  document.head.replaceChildren();
  document.adoptedStyleSheets = [];
  root.removeAttribute("class");
  root.removeAttribute("data-theme");
});

describe("the A2UI bridge", () => {
  it("sets only variables that A2UI defines", () => {
    const defined = document.adoptedStyleSheets
      .flatMap((sheet) => [...sheet.cssRules])
      .map((rule) => rule.cssText)
      .join("\n");
    const names = [...bridge.matchAll(/(--a2ui-[\w-]+):/g)].map(([, name = ""]) => name);

    expect(names).not.toEqual([]);
    expect(names.filter((name) => !defined.includes(`${name}:`))).toEqual([]);
  });

  it("gives A2UI the light tokens", () => {
    expect(readStyle("color-scheme")).toBe("light");
    expect(readStyle("--a2ui-color-primary")).toBe("#18181b");
    expect(readStyle("--a2ui-border-radius")).toBe("1.125rem");
  });

  it.each([
    { name: "class", value: "dark" },
    { name: "data-theme", value: "dark" },
  ])("gives A2UI the dark tokens when $name is $value", ({ name, value }) => {
    root.setAttribute(name, value);

    expect(readStyle("color-scheme")).toBe("dark");
    expect(readStyle("--a2ui-color-primary")).toBe("#fafafa");
  });
});
