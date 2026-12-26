import { parseArgs } from "node:util";
import { z } from "zod";

import { CliError, toMessage } from "./cli-error.ts";
import { cssVariantSchema } from "./config.ts";
import { rendererSchema } from "./renderer.ts";

export const USAGE = `Usage: cuikit add <name...> [options]

Copies blocks into your app and installs the packages they need.

Options:
  --yes                 Do not ask; use the defaults
  --json                Print the result as one JSON object
  --force               Overwrite files that you changed
  --renderer <name>     a2ui or json-render; the default is read from package.json
  --css <variant>       plain or layer (@layer cui); the default is plain
  --skip-install        Write the packages to package.json but do not install them
  --registry <path>     Read block sources from a local folder instead of GitHub
  --help                Show this text
  --version             Show the version`;

const optionsSchema = z.object({
  yes: z.boolean().default(false),
  json: z.boolean().default(false),
  force: z.boolean().default(false),
  renderer: rendererSchema.optional(),
  css: cssVariantSchema.optional(),
  "skip-install": z.boolean().default(false),
  registry: z.string().min(1).optional(),
});

export type AddOptions = z.infer<typeof optionsSchema> & { names: string[] };

export type Command = { kind: "help" } | { kind: "version" } | { kind: "add"; options: AddOptions };

function parseTokens(args: string[]) {
  try {
    return parseArgs({
      args,
      allowPositionals: true,
      options: {
        yes: { type: "boolean" },
        json: { type: "boolean" },
        force: { type: "boolean" },
        renderer: { type: "string" },
        css: { type: "string" },
        "skip-install": { type: "boolean" },
        registry: { type: "string" },
        help: { type: "boolean" },
        version: { type: "boolean" },
      },
    });
  } catch (error) {
    throw new CliError(`${toMessage(error)}\n\n${USAGE}`);
  }
}

export function parseCommand(args: string[]): Command {
  const { values, positionals } = parseTokens(args);
  if (values.help === true) {
    return { kind: "help" };
  }
  if (values.version === true) {
    return { kind: "version" };
  }
  const [command, ...names] = positionals;
  if (command !== "add" || names.length === 0) {
    throw new CliError(`Name at least one block to add.\n\n${USAGE}`);
  }
  const options = optionsSchema.safeParse(values);
  if (!options.success) {
    const details = options.error.issues.map(
      ({ path, message }) => `--${path.join(".")}: ${message}`,
    );
    throw new CliError(details.join("\n"));
  }
  return { kind: "add", options: { ...options.data, names: [...new Set(names)] } };
}
