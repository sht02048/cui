import { defineConfig } from "@playwright/test";

const PORT = 4329;
const baseURL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "tests/browser",
  outputDir: "node_modules/.cache/playwright",
  fullyParallel: true,
  forbidOnly: process.env["CI"] !== undefined,
  use: { baseURL, reducedMotion: "reduce" },
  webServer: {
    command: `pnpm run build && pnpm run preview --ignore-lock --port ${PORT}`,
    url: baseURL,
  },
});
