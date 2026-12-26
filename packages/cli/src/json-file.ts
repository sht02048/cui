import { readFileSync } from "node:fs";
import { z } from "zod";

import { CliError, toMessage } from "./cli-error.ts";

export function parseJson<Schema extends z.ZodType>(
  schema: Schema,
  text: string,
  label: string,
): z.infer<Schema> {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    throw new CliError(`${label} is not valid JSON: ${toMessage(error)}`);
  }
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new CliError(`${label} is not valid:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

export function readOptionalText(path: string): string | undefined {
  try {
    return readFileSync(path, "utf8");
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return undefined;
    }
    throw new CliError(`Could not read ${path}: ${toMessage(error)}`);
  }
}
