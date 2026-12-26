import { defineConfig } from "vitest/config";

const conditions = ["@cuikit/source", "import", "default"];

export default defineConfig({
  resolve: { conditions },
  ssr: { resolve: { conditions } },
  test: {
    projects: [
      {
        test: {
          name: "packages",
          include: ["{apps,packages}/*/src/**/*.test.{ts,tsx}", "registry/**/*.test.{ts,tsx}"],
          environment: "happy-dom",
        },
      },
      {
        test: {
          name: "scripts",
          include: ["scripts/**/*.test.ts"],
          environment: "node",
        },
      },
    ],
  },
});
