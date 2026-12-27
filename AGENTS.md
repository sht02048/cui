# AGENTS.md

CUI is a library of AI chat blocks that work in both A2UI and json-render. Structure, setup, and commands are in [CONTRIBUTING.md](CONTRIBUTING.md). The words block, part, runtime, adapter, and host are defined in [GLOSSARY.md](GLOSSARY.md).

## Where code goes

- A block's code goes in its block source, `registry/<block>/`. Apps copy these files with `@cuikit/cli` and edit them, so keep them easy to read and free of helpers that only this repository has.
- `@cuikit/core` is the runtime. It holds only what every block shares, and no blocks.
- What depends on A2UI or json-render goes in that adapter. Blocks and the runtime do not import either one.
- Do not depend on a headless UI library, shadcn, or Tailwind.

## When to add a block

- A block is one moment in a chat conversation, such as an approval, a choice, an input, or progress.
- It must be better than assembling A2UI Basic or json-render parts in at least one of these ways: it gets an answer from the user, it handles its own states from the first streamed value to the answered record, or it keeps the same shape every time.
- Do not add general-purpose parts such as a button or a card.

## Public repository

- Never put real names, email addresses, hostnames, tailnet addresses, device names, accounts, local paths, or tokens in code, docs, settings, commit messages, or pull requests. A value that enters public history is hard to remove.
- Use made-up values such as `example.com` and `acme` in examples.

## Language

- Write everything in the repository in English: docs, code, commit messages, and pull request titles and bodies.
- Work is tracked in Linear (team key `MIN`, project CUI). Tickets are written in Korean.

## Workflow

- `main` is the only long-lived branch. It changes only through merged pull requests. Do not push to it directly.
- In a Ganger or Orca run, use the branch the run created. Do not create another one: Ganger finds the pull request by the run's branch name.
- Put the Linear key and its link on the first line of the pull request body. When a commit or pull request title carries the ticket number, write it as `(MIN-N)`.
- CI `check` must pass before a merge.
- Merge with a merge commit. Do not squash or rebase.
- When the merge risk in the pull request body is one-way and the blast radius is large, a person merges it. Other pull requests can be merged once the independent review and CI `check` pass.
- Do not bypass the pre-commit hook. Never use `--no-verify`.
- Run `pnpm install` in a new worktree before you commit. The hook uses the tools in `node_modules`.

## TypeScript

- Do not turn off the compiler options in `tsconfig.base.json` from a package config: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `verbatimModuleSyntax`, `noPropertyAccessFromIndexSignature`.
- Do not turn off the oxlint rules: `no-explicit-any`, `no-unsafe-*`, `no-floating-promises`, and `switch-exhaustiveness-check` are errors, and warnings fail too.
- Parse external input (messages and specs sent by agents, user input) with a schema at the boundary and take the type from the schema. Do not attach a type with an `as` assertion: it changes the type without checking the value, so a bad value travels inward.

## Comments

- Do not write comments in code. Explain with tests, names, and structure, which are verified together with the code. A comment is not, and a stale one misleads the next agent.
- Exceptions:
  - Directives that tools require, such as `oxlint-disable`, `@ts-expect-error`, `/// <reference>`, and `@vitest-environment`.
  - TSDoc on the API a package exports publicly. npm users read it in their editor.

## File size

- Keep every code file within 5,000 tokens (bytes / 4). The pre-commit hook and CI block larger files.
- Split by responsibility. Do not delete code or pack several lines into one to get under the limit.
