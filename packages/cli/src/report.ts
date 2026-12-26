import type { PackageVersion } from "./package-json.ts";
import type { PackageManager } from "./package-manager.ts";

export interface Report {
  packageManager: PackageManager | null;
  copiedFiles: string[];
  keptFiles: string[];
  addedPackages: PackageVersion[];
  warnings: string[];
  errors: string[];
}

export function createReport(): Report {
  return {
    packageManager: null,
    copiedFiles: [],
    keptFiles: [],
    addedPackages: [],
    warnings: [],
    errors: [],
  };
}

export function printReport(report: Report, json: boolean): void {
  if (json) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }
  for (const { name, version } of report.addedPackages) {
    console.log(`Added ${name}@${version}`);
  }
  for (const file of report.copiedFiles) {
    console.log(`Copied ${file}`);
  }
  for (const warning of report.warnings) {
    console.error(`Warning: ${warning}`);
  }
  for (const error of report.errors) {
    console.error(`Error: ${error}`);
  }
  if (report.errors.length + report.copiedFiles.length + report.keptFiles.length === 0) {
    console.log("Everything is up to date.");
  }
}
