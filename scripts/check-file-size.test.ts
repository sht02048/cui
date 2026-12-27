import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { findOversizedFiles, formatFailure } from "./check-file-size.ts";

const AT_LIMIT = "a".repeat(20_000);
const OVER_LIMIT = "a".repeat(20_001);

let root: string;

const git = (...args: string[]) => execFileSync("git", args, { cwd: root, stdio: "pipe" });

function write(path: string, content: string): void {
  const target = join(root, path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, content);
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "check-file-size-"));
  git("init", "--quiet");
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("the limit", () => {
  it("accepts a 20,000 byte file", () => {
    write("src/a.ts", AT_LIMIT);

    expect(findOversizedFiles(root)).toEqual([]);
  });

  it("rejects a 20,001 byte file and names it with its token count", () => {
    write("src/a.ts", OVER_LIMIT);

    const oversized = findOversizedFiles(root);

    expect(oversized).toEqual([{ path: "src/a.ts", tokens: 5_001 }]);
    expect(formatFailure(oversized)).toContain("src/a.ts: 5,001 tokens");
  });

  it("counts CRLF line endings as LF", () => {
    write("src/at-limit.ts", "a\r\n".repeat(10_000));
    write("src/over-limit.ts", `${"a\r\n".repeat(10_000)}a`);

    expect(findOversizedFiles(root)).toEqual([{ path: "src/over-limit.ts", tokens: 5_001 }]);
  });

  it("counts bytes, not characters", () => {
    write("src/a.ts", "é".repeat(10_001));

    expect(findOversizedFiles(root)).toEqual([{ path: "src/a.ts", tokens: 5_001 }]);
  });
});

describe("the checked files", () => {
  it.each(["ts", "tsx", "mts", "cts", "js", "mjs", "cjs", "css", "astro"])(
    "checks .%s files",
    (ext) => {
      write(`src/a.${ext}`, OVER_LIMIT);

      expect(findOversizedFiles(root)).toHaveLength(1);
    },
  );

  it.each(["src/a.test.ts", "src/fixtures/a.ts", "src/distance/a.ts"])("checks %s", (path) => {
    write(path, OVER_LIMIT);

    expect(findOversizedFiles(root)).toHaveLength(1);
  });

  it.each([
    "src/a.d.ts",
    "packages/core/dist/a.js",
    "vendor/a.js",
    "docs/a.md",
    "src/generated/a.ts",
    "src/routes.gen.ts",
    "src/a.min.js",
  ])("skips %s", (path) => {
    write(path, OVER_LIMIT);

    expect(findOversizedFiles(root)).toEqual([]);
  });

  it("checks tracked and new files but not ignored or deleted ones", () => {
    write(".gitignore", "ignored.ts\n");
    write("ignored.ts", OVER_LIMIT);
    write("new.ts", OVER_LIMIT);
    write("tracked.ts", OVER_LIMIT);
    write("deleted.ts", OVER_LIMIT);
    git("add", "tracked.ts", "deleted.ts");
    rmSync(join(root, "deleted.ts"));

    expect(findOversizedFiles(root).map(({ path }) => path)).toEqual(["new.ts", "tracked.ts"]);
  });
});
