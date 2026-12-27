import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const MINIMUM_CONTRAST = 3;
const theme = readFileSync(resolve(import.meta.dirname, "../registry/theme/theme.css"), "utf8");
const [light = "", dark = ""] = theme.split(".dark,");

const readColors = (css: string) =>
  new Map(
    [...css.matchAll(/(--cui-[\w-]+): (#[0-9a-f]{6});/g)].map(([, name = "", value = ""]) => [
      name,
      value,
    ]),
  );

function toLuminance(color: string): number {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(color.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function toContrast(one: string, other: string): number {
  const [darker = 0, lighter = 0] = [toLuminance(one), toLuminance(other)].toSorted(
    (a, b) => a - b,
  );
  return (lighter + 0.05) / (darker + 0.05);
}

describe.each([
  { name: "light", css: light },
  { name: "dark", css: dark },
])("the format colors of the $name theme", ({ css }) => {
  const colors = readColors(css);
  const tile = colors.get("--cui-background") ?? "";
  const formats = [...colors].filter(([name]) => name.startsWith("--cui-format-"));

  it("cover every format that has its own color", () => {
    expect(formats).toHaveLength(11);
  });

  it.each(formats)("can be read on the tile: %s", (_, color) => {
    expect(toContrast(color, tile)).toBeGreaterThanOrEqual(MINIMUM_CONTRAST);
  });
});
