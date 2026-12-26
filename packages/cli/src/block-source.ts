import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";

import { CliError, toMessage } from "./cli-error.ts";
import type { CssVariant } from "./config.ts";
import { parseJson } from "./json-file.ts";

const REPOSITORY = "sht02048/cui";
const INDEX_FILE = "registry.json";
const TIMEOUT_MS = 30_000;

const indexSchema = z.record(
  z.string().regex(/^[a-z0-9-]+$/),
  z.array(z.string().regex(/^[a-z0-9-]+(\.[a-z]+)+$/)).min(1),
);

export type ReadSource = (path: string) => Promise<string>;

export interface SourceFile {
  path: string;
  content: string;
}

export interface SourceItem {
  isBlock: boolean;
  files: SourceFile[];
}

export function readFromFolder(folder: string): ReadSource {
  return async (path) => {
    const file = join(folder, path);
    try {
      return await readFile(file, "utf8");
    } catch (error) {
      throw new CliError(`Could not read ${file}: ${toMessage(error)}`);
    }
  };
}

export function readFromGitHub(version: string): ReadSource {
  return async (path) => {
    const url = `https://raw.githubusercontent.com/${REPOSITORY}/v${version}/registry/${path}`;
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return await response.text();
    } catch (error) {
      throw new CliError(`Could not download ${url}: ${toMessage(error)}`);
    }
  };
}

function toLayer(css: string): string {
  return `@layer cui {\n${css.trimEnd().replace(/^(?=.)/gm, "  ")}\n}\n`;
}

export async function loadItems(
  read: ReadSource,
  names: string[],
  css: CssVariant,
): Promise<SourceItem[]> {
  const index = new Map(
    Object.entries(parseJson(indexSchema, await read(INDEX_FILE), `The block list ${INDEX_FILE}`)),
  );
  const unknown = names.filter((name) => !index.has(name));
  if (unknown.length > 0) {
    throw new CliError(
      `Unknown: ${unknown.join(", ")}. You can add: ${[...index.keys()].join(", ")}.`,
    );
  }
  return Promise.all(
    names.map(async (name) => {
      const files = index.get(name) ?? [];
      const isBlock = files.some((file) => !file.endsWith(".css"));
      return {
        isBlock,
        files: await Promise.all(
          files.map(async (file) => {
            const path = `${name}/${file}`;
            const content = await read(path);
            const inLayer = isBlock && css === "layer" && file.endsWith(".css");
            return { path, content: inLayer ? toLayer(content) : content };
          }),
        ),
      };
    }),
  );
}
