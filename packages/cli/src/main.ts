#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { z } from "zod";

import { add } from "./add.ts";
import { parseCommand, USAGE } from "./arguments.ts";
import { askInTerminal } from "./ask.ts";
import { toMessage } from "./cli-error.ts";
import { parseJson } from "./json-file.ts";
import { createReport, printReport } from "./report.ts";

function readVersion(): string {
  const text = readFileSync(new URL("../package.json", import.meta.url), "utf8");
  return parseJson(z.object({ version: z.string() }), text, "package.json of cuikit").version;
}

async function main(args: string[]): Promise<void> {
  const report = createReport();
  try {
    const command = parseCommand(args);
    if (command.kind === "help") {
      console.log(USAGE);
      return;
    }
    if (command.kind === "version") {
      console.log(readVersion());
      return;
    }
    await add({
      directory: process.cwd(),
      version: readVersion(),
      options: command.options,
      ask: askInTerminal,
      report,
    });
  } catch (error) {
    report.errors.push(toMessage(error));
    process.exitCode = 1;
  }
  printReport(report, args.includes("--json"));
}

await main(process.argv.slice(2));
