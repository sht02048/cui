import { existsSync, writeFileSync } from "node:fs";
import { join, posix, relative, resolve, sep } from "node:path";

import type { AddOptions } from "./arguments.ts";
import type { Ask } from "./ask.ts";
import { loadItems, readFromFolder, readFromGitHub } from "./block-source.ts";
import { CliError } from "./cli-error.ts";
import { CONFIG_FILE, type Config, readConfig, writeConfig } from "./config.ts";
import { type CopyResult, copyFiles } from "./copy-files.ts";
import { type PackageJson, readPackageJson, writeDependencies } from "./package-json.ts";
import { detectPackageManager, installPackages, isInstalled } from "./package-manager.ts";
import { ADAPTERS, detectRenderers, type Renderer, rendererSchema } from "./renderer.ts";
import type { Report } from "./report.ts";

export interface AddContext {
  directory: string;
  version: string;
  options: AddOptions;
  ask: Ask;
  report: Report;
}

async function chooseRenderers(packageJson: PackageJson, context: AddContext): Promise<Renderer[]> {
  const { options, ask } = context;
  if (options.renderer !== undefined) {
    return [options.renderer];
  }
  const detected = detectRenderers(packageJson);
  if (detected.length > 0) {
    return detected;
  }
  const hint = "Pass --renderer a2ui or --renderer json-render.";
  if (options.yes) {
    throw new CliError(
      `package.json has neither @a2ui/react nor @json-render/react, so the renderer is unknown. ${hint}`,
    );
  }
  const answer = await ask("Which renderer does your app use, a2ui or json-render?", hint);
  const renderer = rendererSchema.safeParse(answer);
  if (!renderer.success) {
    throw new CliError(`"${answer}" is not a renderer. ${hint}`);
  }
  return [renderer.data];
}

async function chooseConfig(context: AddContext): Promise<Config> {
  const { directory, options, ask } = context;
  const saved = readConfig(directory);
  if (saved !== undefined) {
    return { ...saved, css: options.css ?? saved.css };
  }
  const defaultPath = existsSync(join(directory, "src")) ? "src/blocks" : "blocks";
  const answer = options.yes
    ? ""
    : await ask(
        `Where should the blocks go? (${defaultPath})`,
        `Pass --yes to use ${defaultPath}, or set "path" in ${CONFIG_FILE}.`,
      );
  const path = relative(directory, resolve(directory, answer || defaultPath)) || ".";
  return { path: path.split(sep).join("/"), css: options.css ?? "plain", files: {} };
}

function addPackages(packageJson: PackageJson, renderers: Renderer[], context: AddContext): void {
  const { directory, options, report } = context;
  const version = `^${context.version}`;
  const needed = ["@cuikit/core", ...renderers.map((renderer) => ADAPTERS[renderer])];
  for (const name of needed) {
    const declared = packageJson.packages.get(name);
    if (declared !== undefined && ![version, context.version].includes(declared)) {
      report.warnings.push(
        `package.json has ${name} at ${declared}, but these blocks are made for ${version}. Change it if a block does not work.`,
      );
    }
  }
  const zod = packageJson.packages.get("zod");
  if (zod === undefined) {
    report.warnings.push("Blocks import zod 4, which is not in package.json. Add zod@^4.");
  } else if (isBeforeZod4(zod)) {
    report.warnings.push(
      `Blocks import zod 4, but package.json has zod at ${zod}. Change it to ^4.0.0.`,
    );
  }
  const added = needed
    .filter((name) => !packageJson.packages.has(name))
    .map((name) => ({ name, version }));
  if (added.length > 0) {
    writeDependencies(packageJson, added);
  }
  const mustInstall = added.length > 0 || !needed.every((name) => isInstalled(name, directory));
  if (mustInstall && !options["skip-install"]) {
    install(packageJson, context);
  }
  report.addedPackages = added;
}

function isBeforeZod4(range: string): boolean {
  return range.split("||").every((part) => /^\s*[~^=v]*\s*[0-3](\.|\s|$)/.test(part));
}

function install(packageJson: PackageJson, { directory, report }: AddContext): void {
  if (report.packageManager === null) {
    report.warnings.push(
      "Found no lockfile of pnpm, npm, or bun, so the packages are only in package.json. Install them with your package manager.",
    );
    return;
  }
  try {
    installPackages(report.packageManager, directory);
  } catch (error) {
    writeFileSync(packageJson.path, packageJson.text);
    throw error;
  }
}

export async function add(context: AddContext): Promise<void> {
  const { directory, version, options, report } = context;
  const packageJson = readPackageJson(directory);
  report.packageManager = detectPackageManager(directory) ?? null;

  const read =
    options.registry === undefined
      ? readFromGitHub(version)
      : readFromFolder(resolve(directory, options.registry));
  const css = options.css ?? readConfig(directory)?.css ?? "plain";
  const items = await loadItems(read, options.names, css);

  const needsPackages = items.some(({ isBlock }) => isBlock);
  const renderers = needsPackages ? await chooseRenderers(packageJson, context) : [];
  const config = await chooseConfig(context);
  if (needsPackages) {
    addPackages(packageJson, renderers, context);
  }

  const inProject = (path: string) => posix.join(config.path, path);
  const result: CopyResult = { copied: [], kept: [], hashes: { ...config.files } };
  try {
    copyFiles(
      items.flatMap(({ files }) => files),
      resolve(directory, config.path),
      options.force,
      result,
    );
  } finally {
    report.copiedFiles = result.copied.map(inProject);
    report.keptFiles = result.kept.map(inProject);
    writeConfig(directory, { ...config, files: result.hashes });
  }
  for (const file of report.keptFiles) {
    report.warnings.push(
      `${file} has changes that cuikit did not make, so it was not overwritten. Pass --force to replace it.`,
    );
  }
}
