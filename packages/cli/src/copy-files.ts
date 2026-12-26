import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

import type { SourceFile } from "./block-source.ts";
import { readOptionalText } from "./json-file.ts";

export interface CopyResult {
  copied: string[];
  kept: string[];
  hashes: Record<string, string>;
}

function hash(content: string): string {
  return createHash("sha256").update(content.replaceAll("\r\n", "\n")).digest("hex");
}

export function copyFiles(
  files: SourceFile[],
  target: string,
  recorded: Record<string, string>,
  force: boolean,
): CopyResult {
  const result: CopyResult = { copied: [], kept: [], hashes: { ...recorded } };
  const compared = files.map(({ path, content }) => {
    const file = resolve(target, path);
    const current = readOptionalText(file);
    return { path, content, file, currentHash: current === undefined ? undefined : hash(current) };
  });
  for (const { path, content, file, currentHash } of compared) {
    const sourceHash = hash(content);
    if (currentHash !== sourceHash) {
      if (currentHash !== undefined && currentHash !== recorded[path] && !force) {
        result.kept.push(path);
        continue;
      }
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, content);
      result.copied.push(path);
    }
    result.hashes[path] = sourceHash;
  }
  return result;
}
