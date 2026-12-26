import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";

import { CliError } from "./cli-error.ts";

export type PackageManager = "pnpm" | "bun" | "npm";

const LOCKFILES: [file: string, packageManager: PackageManager][] = [
  ["pnpm-lock.yaml", "pnpm"],
  ["bun.lock", "bun"],
  ["bun.lockb", "bun"],
  ["package-lock.json", "npm"],
  ["npm-shrinkwrap.json", "npm"],
];

const INSTALL_COMMANDS: Record<PackageManager, string> = {
  pnpm: "pnpm install --no-frozen-lockfile",
  bun: "bun install",
  npm: "npm install",
};

export function detectPackageManager(directory: string): PackageManager | undefined {
  const found = LOCKFILES.find(([file]) => existsSync(join(directory, file)));
  if (found !== undefined) {
    return found[1];
  }
  const parent = dirname(directory);
  const isTop =
    parent === directory || [".git", "yarn.lock"].some((name) => existsSync(join(directory, name)));
  return isTop ? undefined : detectPackageManager(parent);
}

export function isInstalled(name: string, directory: string): boolean {
  const parent = dirname(directory);
  return (
    existsSync(join(directory, "node_modules", name)) ||
    (parent !== directory && isInstalled(name, parent))
  );
}

export function installPackages(packageManager: PackageManager, directory: string): void {
  const command = INSTALL_COMMANDS[packageManager];
  const { status } = spawnSync(command, {
    cwd: directory,
    shell: true,
    stdio: ["ignore", 2, 2],
  });
  if (status !== 0) {
    throw new CliError(`"${command}" failed. No block files were copied.`);
  }
}
