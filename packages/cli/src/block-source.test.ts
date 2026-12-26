// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";

import { loadItems, readFromGitHub } from "./block-source.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

it("downloads block files from the tag of the CLI version", async () => {
  const files = new Map([
    ["registry.json", '{ "theme": ["theme.css"] }'],
    ["theme/theme.css", ":root {}\n"],
  ]);
  const base = "https://raw.githubusercontent.com/sht02048/cui/v1.2.3/registry/";
  vi.stubGlobal("fetch", async (url: string) => {
    const content = files.get(url.replace(base, ""));
    return new Response(content, { status: content === undefined ? 404 : 200 });
  });
  const read = readFromGitHub("1.2.3");

  await expect(loadItems(read, ["theme"], "plain")).resolves.toEqual([
    { isBlock: false, files: [{ path: "theme/theme.css", content: ":root {}\n" }] },
  ]);
  await expect(read("missing.css")).rejects.toThrow(`${base}missing.css: HTTP 404`);
});

it("rejects a block list that names a file outside its folder", async () => {
  const read = async () => '{ "theme": ["../theme.css"] }';

  await expect(loadItems(read, ["theme"], "plain")).rejects.toThrow("registry.json is not valid");
});
