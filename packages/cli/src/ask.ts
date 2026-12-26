import { createInterface } from "node:readline/promises";

import { CliError } from "./cli-error.ts";

export type Ask = (question: string, hint: string) => Promise<string>;

export const askInTerminal: Ask = async (question, hint) => {
  if (!process.stdin.isTTY) {
    throw new CliError(`Cannot ask "${question}" without a terminal. ${hint}`);
  }
  const terminal = createInterface({ input: process.stdin, output: process.stderr });
  const canceled = new AbortController();
  terminal.once("close", () => canceled.abort());
  try {
    return (await terminal.question(`${question} `, { signal: canceled.signal })).trim();
  } catch {
    throw new CliError("Canceled.");
  } finally {
    terminal.close();
  }
};
