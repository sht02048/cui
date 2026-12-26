import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

import { parseJson, readOptionalText } from "./json-file.ts";

export const CONFIG_FILE = "cuikit.json";

export const cssVariantSchema = z.enum(["plain", "layer"]);

const configSchema = z.looseObject({
  path: z.string().min(1),
  css: cssVariantSchema.default("plain"),
  files: z.record(z.string(), z.string()).default({}),
});

export type CssVariant = z.infer<typeof cssVariantSchema>;
export type Config = z.infer<typeof configSchema>;

export function readConfig(directory: string): Config | undefined {
  const text = readOptionalText(join(directory, CONFIG_FILE));
  return text === undefined ? undefined : parseJson(configSchema, text, CONFIG_FILE);
}

export function writeConfig(directory: string, config: Config): void {
  writeFileSync(join(directory, CONFIG_FILE), `${JSON.stringify(config, null, 2)}\n`);
}
