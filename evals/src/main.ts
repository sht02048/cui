import { parseArgs } from "node:util";

import { approval } from "@cuikit/registry/approval";

import { createClaude } from "./claude.js";
import { CASES_DIRECTORY, loadCases } from "./eval-case.js";
import { formatResult, formatTotals } from "./report.js";
import { type CaseResult, runCases } from "./run-cases.js";

const DEFAULT_MODEL = "claude-opus-5-6";
const EXIT_FAILED = 1;
const EXIT_NOT_STARTED = 2;

async function main(): Promise<number> {
  const { values } = parseArgs({
    options: { model: { type: "string", default: DEFAULT_MODEL } },
  });
  const apiKey = process.env["ANTHROPIC_API_KEY"]?.trim();
  if (apiKey === undefined || apiKey === "") {
    console.error("No API key: set the ANTHROPIC_API_KEY environment variable and run it again.");
    return EXIT_NOT_STARTED;
  }

  const cases = loadCases(CASES_DIRECTORY);
  console.log(`Model: ${values.model}\n`);
  const results: CaseResult[] = [];
  for await (const result of runCases(cases, [approval], createClaude(apiKey, values.model))) {
    results.push(result);
    console.log(formatResult(result));
  }
  console.log(`\n${formatTotals(results)}`);
  return results.every(({ status }) => status === "passed") ? 0 : EXIT_FAILED;
}

try {
  process.exitCode = await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = EXIT_NOT_STARTED;
}
