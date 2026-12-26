import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

import { CliError } from "./cli-error.ts";
import { parseJson, readOptionalText } from "./json-file.ts";

const dependenciesSchema = z.record(z.string(), z.string()).default({});
const packageJsonSchema = z.object({
  dependencies: dependenciesSchema,
  devDependencies: dependenciesSchema,
  peerDependencies: dependenciesSchema,
});
const contentSchema = z.record(z.string(), z.unknown());

export interface PackageJson {
  path: string;
  text: string;
  packages: Map<string, string>;
}

export interface PackageVersion {
  name: string;
  version: string;
}

export function readPackageJson(directory: string): PackageJson {
  const path = join(directory, "package.json");
  const text = readOptionalText(path);
  if (text === undefined) {
    throw new CliError("There is no package.json here. Run cuikit in the folder of your app.");
  }
  const { dependencies, devDependencies, peerDependencies } = parseJson(
    packageJsonSchema,
    text,
    "package.json",
  );
  return {
    path,
    text,
    packages: new Map(Object.entries({ ...peerDependencies, ...devDependencies, ...dependencies })),
  };
}

export function writeDependencies(packageJson: PackageJson, added: PackageVersion[]): void {
  const content = parseJson(contentSchema, packageJson.text, "package.json");
  const { dependencies } = packageJsonSchema.parse(content);
  const entries = [
    ...Object.entries(dependencies),
    ...added.map(({ name, version }) => [name, version] as const),
  ].toSorted(([left], [right]) => (left < right ? -1 : 1));
  const indent = /^([ \t]+)"/m.exec(packageJson.text)?.[1] ?? "  ";
  const updated = { ...content, dependencies: Object.fromEntries(entries) };
  writeFileSync(packageJson.path, `${JSON.stringify(updated, null, indent)}\n`);
}
