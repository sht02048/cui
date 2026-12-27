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
          css: true,
          server: { deps: { inline: [/@json-render/] } },
        },
      },
      {
        test: {
          name: "site",
          include: ["apps/site/tests/**/*.test.ts"],
          environment: "happy-dom",
          environmentOptions: {
            happyDOM: {
              settings: { disableCSSFileLoading: true, handleDisabledFileLoadingAsSuccess: true },
            },
          },
          globalSetup: ["apps/site/tests/build-site.ts"],
        },
      },
      {
        test: {
          name: "evals",
          include: ["evals/src/**/*.test.ts"],
          environment: "node",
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
