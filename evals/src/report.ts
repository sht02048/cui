import type { CaseResult } from "./run-cases.js";

const indent = (text: string) => text.replaceAll(/^/gm, "    ");

export function formatResult(result: CaseResult): string {
  const label = `${result.name} [${result.renderer}]`;
  switch (result.status) {
    case "passed":
      return `PASS  ${label}`;
    case "failed":
      return [
        `FAIL  ${label}`,
        ...result.failures.map((failure) => `  - ${failure}`),
        "  Answer:",
        indent(result.answer),
      ].join("\n");
    case "error":
      return `ERROR ${label}\n  - ${result.reason}`;
  }
}

export function formatTotals(results: readonly CaseResult[]): string {
  const count = (status: CaseResult["status"]) =>
    results.filter((result) => result.status === status).length;
  return `${count("passed")} passed, ${count("failed")} failed, ${count("error")} errors, ${results.length} total`;
}
