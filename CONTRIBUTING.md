# Contributing

Read [`AGENTS.md`](AGENTS.md) for the working rules. Pull requests target `main`.

## Structure

| Path                   | Package               | Role                                                                               |
| ---------------------- | --------------------- | ---------------------------------------------------------------------------------- |
| `registry`             | `@cuikit/registry`    | Block sources that apps copy; private, not published                               |
| `packages/core`        | `@cuikit/core`        | Runtime: the block definition format and what every block shares                   |
| `packages/a2ui`        | `@cuikit/a2ui`        | Adapter that exposes blocks to A2UI                                                |
| `packages/json-render` | `@cuikit/json-render` | Adapter that exposes blocks to json-render                                         |
| `packages/cli`         | `@cuikit/cli`         | The `cuikit` command that copies block sources into an app                         |
| `apps/site`            | `@cuikit/site`        | The public site: documentation and live block pages; private, not published        |
| `evals`                | `@cuikit/evals`       | Checks with a real LLM that an agent picks the right block; private, not published |

[`GLOSSARY.md`](GLOSSARY.md) defines block, part, runtime, adapter, and host.

[`brand`](brand/README.md) has the logo files and the rules for using them.

### Block sources

Each block is a folder in `registry` with three files, named after the folder. A block that would get too large can have more files, such as `registry/artifact/artifact-formats.ts`:

| File                                   | Content                                                                                                                      |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `registry/approval/approval.schema.ts` | What agents see, made with `defineBlock`: name, guide, props, events, and an example. It does not import React               |
| `registry/approval/approval.tsx`       | The React component, joined to the definition with `implementBlock`. It draws the `streaming`, `ready`, and `invalid` states |
| `registry/approval/approval.css`       | The styles, with `data-cui-*` selectors and `--cui-*` tokens                                                                 |

`registry/theme/theme.css` and `registry/a2ui-bridge/a2ui-bridge.css` are optional CSS files, not blocks. A folder that holds only CSS does not count as a block.

`scripts/build-block-css.ts` runs each block's CSS through Lightning CSS and writes two files that are not minified: `registry/dist/<block>/<block>.css` and `<block>.layer.css`, which has the same rules in `@layer cui`. `scripts/build-block-css.test.ts` checks the result:

- Every selector is inside `:where()` and uses only `data-cui-*` attributes and the states `hover`, `active`, `focus-visible`, `focus-within`, and `disabled`. A pseudo-element such as `::before` cannot go inside `:where()`, so use an element with its own `data-cui-slot`.
- Motion goes in `@media (prefers-reduced-motion: no-preference)`, and the name of its `@keyframes` starts with `cui-<block>-`.
- Colors appear only as the default of a token, as in `var(--cui-border, #e4e4e7)`. The file declares no token and does not use `light-dark()` or `prefers-color-scheme`.
- Each default is the same as the light value in `theme.css`. To add a token, add it to `TOKENS` in `scripts/find-css-problems.ts` and to the theme.

Tests and the site import blocks from `@cuikit/registry/<block>`, `@cuikit/registry/<block>.schema`, and `@cuikit/registry/<block>.css`. `registry/registry.test.ts` finds every folder in `registry` and checks its files, guide, and example, so a new block needs no new entry there.

### CLI

`cuikit add` reads `registry/registry.json`, which lists the files of every block and optional CSS file, and then downloads those files. When you add a folder to `registry`, add it there too; `registry/registry.test.ts` fails if you forget. An entry with only CSS files is an optional file: the CLI does not install packages for it or put it in a layer. For block CSS in `@layer cui`, the CLI wraps the source file itself, because `registry/dist` is not in git.

The CLI downloads from the tag `v<version>` of this repository, where the version is its own, and adds `@cuikit/core` and the adapters at the same version. So a release has to push that tag, in addition to the tags that Changesets makes.

To try the CLI from the repository, run it in the folder of an app and point it at your working copy. Node runs the TypeScript source without a build:

```sh
node <repository>/packages/cli/src/main.ts add approval --registry <repository>/registry --skip-install
```

| Option              | For development and tests                                              |
| ------------------- | ---------------------------------------------------------------------- |
| `--registry <path>` | Reads block sources from a local `registry` folder instead of GitHub   |
| `--skip-install`    | Writes the packages to `package.json` but does not run an installation |

The other options are in the [Install page](https://cui.minsug.me/install/#options) of the site. The tests in `packages/cli/src/add.test.ts` run the CLI as a process in a temporary app and do not use the network.

### Packages

The published packages are ESM only. The build does not minify them, and they ship source maps and `src`, so that a coding agent can read them in `node_modules`. An entry point that uses React starts with `"use client"`. `@cuikit/core` and `@cuikit/json-render/catalog` do not load React, so a server can use them to build a prompt. The React code that both adapters share is in `@cuikit/core/react`. Inside the repository, typecheck and tests resolve `@cuikit/*` imports to `src` through the `@cuikit/source` export condition, so they do not need a build first. `pnpm build` and published packages use `dist`.

[Changesets](https://github.com/changesets/changesets) keeps the four published packages on one version.

### Site

`apps/site` is an Astro app that builds to static files in `apps/site/dist`. The documentation pages are MDX files in `src/pages`, and the live block is a React island. It reads the packages from `src` and the blocks from `registry`, in the build too, so it needs no build of the packages first, and a change in either shows up in `pnpm dev`.

The home page is `src/pages/index.astro`, with its parts in `src/home`. It has its own header instead of the contents. The chat replay draws the approval, and the grid draws one live example of each block. Both use the A2UI adapter and the same messages as the pages of the blocks.

The contents list every block that has a schema file in `registry`. The page of a block, `src/pages/blocks/<block>.astro`, is written by hand, because each block needs its own example conversation. That conversation and its controls are in `src/<block>-stage`, and `src/stage` has what every page shares: the frame, the previews in both renderers, and the messages; `BlockReference` fills in the props, the guide, and the events from the definition. The server cannot draw a block through A2UI, so `CardPlace` in `src/stage` keeps room for the first card until the scripts load. When a change makes that card taller or shorter, update its height in `src/stage/card-place.css`, or in `src/home/block-grid.css` for the artifact on the home page. A page with a live block also has a `rel="expect"` link in its head, so that the browser does not paint half of the page and then move it. The stage loads the json-render preview when the visitor picks that renderer, and the A2UI card stays until it arrives, so nothing else on a block page may import `@cuikit/json-render` or `@json-render/react`. What the definition does not say, such as what each status looks like, is in `src/notes/<block>.mdx`. `src/notes` also has the sections that both adapter pages share. `pnpm test` fails when a block has no page, or when the slots on the theming page differ from those in `registry`.

Every page has its CSS in the HTML. The browser fetches the pages of visible links, and Chromium also draws the page of a link in advance while the pointer is on it. The scripts of that page run before the reader sees it, so motion that starts on its own has to wait, as the chat replay does with `usePrerendering`.

A change of page is a CSS view transition, set up at the top of `src/styles/page.css`: the page fades in 0.15 seconds, and the contents stay in place. It is off with reduced motion, and a browser without cross-document view transitions changes the page at once.

Code blocks in MDX get their colors in the build, from the theme in `src/code-block/shiki-config.ts`. The label above a block comes from its language, or from a title such as ` ```yaml title="pnpm-workspace.yaml" `. The build fails when a language has no label. Every MDX file with a code block exports `components` with `pre: CodeBlock`.

The tests are in `apps/site/tests`. `static-output.test.ts` builds the site and reads the HTML. The files in `browser` run in Chromium with Playwright, against a fresh build. Install the browser once:

```sh
pnpm --filter @cuikit/site exec playwright install --only-shell chromium
```

`astro check` needs TypeScript 6, so the site has its own copy. The rest of the repository uses TypeScript 7.

## Getting started

You need Node 24 and the pnpm version set in the `packageManager` field of `package.json`.

```sh
nvm use
pnpm install   # also installs the lefthook pre-commit hook
```

Run `pnpm install` in every new worktree before you commit.

## Commands

| Command                | What it does                                                                                          |
| ---------------------- | ----------------------------------------------------------------------------------------------------- |
| `pnpm typecheck`       | Type-checks the root scripts and every package                                                        |
| `pnpm lint`            | Runs oxlint in type-aware mode; warnings fail                                                         |
| `pnpm format`          | Formats with oxfmt                                                                                    |
| `pnpm format:check`    | Checks formatting                                                                                     |
| `pnpm check:file-size` | Fails when a code file is over 5,000 tokens (bytes / 4)                                               |
| `pnpm test`            | Runs Vitest; package tests run in happy-dom, and the site is built first                              |
| `pnpm test:browser`    | Runs the browser tests of the site; needs Chromium, see [Site](#site)                                 |
| `pnpm eval:blocks`     | Asks a real LLM to answer the cases in `evals/cases` and scores the blocks it picks; needs an API key |
| `pnpm dev`             | Starts the site dev server and prints its URL                                                         |
| `pnpm build`           | Builds every package, block CSS, and the site into `dist`                                             |
| `pnpm changeset`       | Records a version bump and changelog entry for a package change                                       |

## Block selection eval

`pnpm eval:blocks` checks whether an agent picks the right block. It sends each case in `evals/cases` to Claude with the catalog and the prompt that the adapters create, reads the blocks in the answer, and scores them with fixed rules. No LLM judges the answers.

**It does not run in CI.** Run it yourself after you change a block's guide, props, or example, the shared rules, or an adapter's prompt. Each case is one paid API call per renderer.

```sh
export ANTHROPIC_API_KEY=...   # the only place the key is read from; do not write it to a file in the repository
pnpm eval:blocks
pnpm eval:blocks --model claude-sonnet-5-6   # the default is claude-opus-5-6
```

It prints `PASS`, `FAIL`, or `ERROR` for each case and renderer, then the totals. `FAIL` comes with the reasons and the model's answer. `ERROR` means that there is no answer to score, for example because the API call failed. The command exits with a failure code unless every case passes, and also when the key is missing. A model does not answer the same way every time, so run it again before you act on a single failure.

A case is one JSON file. CI checks the format of every case file, and that the blocks and props it names exist.

| Field             | Meaning                                                                                               |
| ----------------- | ----------------------------------------------------------------------------------------------------- |
| `description`     | Why the case expects what it expects                                                                  |
| `renderers`       | `a2ui`, `json-render`, or both                                                                        |
| `conversation`    | Messages with a `role` (`user` or `assistant`) and `content`. It starts and ends with the user        |
| `requiredBlocks`  | Blocks that must be in the answer: `name`, and optionally `props` that must have exactly these values |
| `forbiddenBlocks` | Names of blocks that must not be in the answer                                                        |
| `noUi`            | `true` when the answer must be text only                                                              |

In a value of `props`, name only the fields of an object that matter, and only the first items of a list. The answer can have more.

UI that the renderer cannot show, such as broken JSON or a block with invalid props, fails every case. UI written outside the format that the prompt asks for counts as text, because the app shows it as text. The scorer does not notice an A2UI binding that points to missing data, or a block that the same answer hides or deletes.

`evals/src/blocks.ts` lists the blocks that the model can pick from. Add a new block there before you write cases for it.

## Checks

The pre-commit hook stops when `node_modules` is missing. Otherwise it runs lint, format check, typecheck, and the file size check in parallel.

CI (GitHub Actions) runs on pull requests and on pushes to `main`: typecheck → lint → format check → file size → test → build → browser test. The `check` job waits for every other job and fails if any of them failed, was cancelled, or was skipped. `check` is the status check that `main` requires, so do not rename it. When you add a job, add it to the `needs` of `check` and to the results that `check` tests.
