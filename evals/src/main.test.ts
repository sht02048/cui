import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { expect, it } from "vitest";

import { createClaude } from "./claude.js";

const ROOT = join(import.meta.dirname, "../..");

it.each([undefined, " "])(
  "stops with a notice and a failure code when the API key is %j",
  { timeout: 30_000 },
  (key) => {
    const { status, stderr, stdout } = spawnSync("pnpm", ["run", "eval:blocks"], {
      cwd: ROOT,
      encoding: "utf8",
      env: { ...process.env, ANTHROPIC_API_KEY: key },
    });

    expect(stderr).toContain("No API key: set the ANTHROPIC_API_KEY environment variable");
    expect(stdout).not.toContain("Model:");
    expect(status).toBeGreaterThan(0);
  },
);

it("keeps the API key out of the error when the key cannot be sent", async () => {
  const key = "made-up\nkey";
  const ask = createClaude(key, "claude-opus-5-6");

  const error: unknown = await ask({
    system: "",
    messages: [{ role: "user", content: "Hi" }],
  }).catch((reason: unknown) => reason);

  expect(error).toBeInstanceOf(Error);
  expect(String(error)).not.toContain("made-up");
});
