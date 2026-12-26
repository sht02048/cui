# Contributing

Read [`AGENTS.md`](AGENTS.md) for the working rules. Pull requests target `main`.

## Structure

| Path                   | Package               | Role                                                                |
| ---------------------- | --------------------- | ------------------------------------------------------------------- |
| `packages/core`        | `@cuikit/core`        | Component definitions and React components                          |
| `packages/a2ui`        | `@cuikit/a2ui`        | Adapter that exposes the components to A2UI                         |
| `packages/json-render` | `@cuikit/json-render` | Adapter that exposes the components to json-render                  |
| `apps/playground`      | `@cuikit/playground`  | Shows the same components in both renderers; private, not published |

The packages are ESM only. Inside the repository, typecheck and tests resolve `@cuikit/*` imports to `src` through the `@cuikit/source` export condition, so they do not need a build first. `pnpm build` and published packages use `dist`.

[Changesets](https://github.com/changesets/changesets) keeps the three packages on one version.

The playground draws the same approval from a fixed A2UI message list and a fixed json-render spec, so it needs no model and no API key. `pnpm dev` reads the packages from `src`, so a change in a component shows up without a build.

## Getting started

You need Node 24 and the pnpm version set in the `packageManager` field of `package.json`.

```sh
nvm use
pnpm install   # also installs the lefthook pre-commit hook
```

Run `pnpm install` in every new worktree before you commit.

## Commands

| Command                | What it does                                                    |
| ---------------------- | --------------------------------------------------------------- |
| `pnpm typecheck`       | Type-checks the root scripts and every package                  |
| `pnpm lint`            | Runs oxlint in type-aware mode; warnings fail                   |
| `pnpm format`          | Formats with oxfmt                                              |
| `pnpm format:check`    | Checks formatting                                               |
| `pnpm check:file-size` | Fails when a code file is over 5,000 tokens (bytes / 4)         |
| `pnpm test`            | Runs Vitest; package tests run in happy-dom                     |
| `pnpm dev`             | Starts the playground dev server and prints its URL             |
| `pnpm build`           | Builds every package and the playground into their `dist`       |
| `pnpm changeset`       | Records a version bump and changelog entry for a package change |

## Checks

The pre-commit hook stops when `node_modules` is missing. Otherwise it runs lint, format check, typecheck, and the file size check in parallel.

CI (GitHub Actions) runs on pull requests and on pushes to `main`: typecheck → lint → format check → file size → test → build. The `check` job waits for every other job and fails if any of them failed, was cancelled, or was skipped. `check` is the status check that `main` requires, so do not rename it. When you add a job, add it to the `needs` of `check` and to the results that `check` tests.
