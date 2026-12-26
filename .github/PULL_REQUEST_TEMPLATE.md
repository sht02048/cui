<!--
A pull request is written so a person can judge it quickly. Keep it to one screen (about 30 lines) that a reviewer can decide on within a minute.
Use only the three sections below. Do not add or rename sections.
Leave out the work process, environment setup, typecheck results, checklists, and revision history.
Delete these comments before you publish.
-->

## Summary

<!--
Put the Linear key and link on the first line, then say why the change was made in one or two sentences.
Show the change with a picture rather than prose. Pick the one smallest picture that makes the point:
- Logic or state change: pseudocode
- Execution flow: call tree
- Screen structure: component tree
- File responsibilities or a wide refactor: shallow file tree
- Several parts exchanging data: Mermaid
-->

MIN-N <Linear link>

## Evidence

<!--
Report only what you actually ran. Do not report something unverified as passed.
Give one before/after pair. Fold long output into a single <details> at the end.
Attach a screenshot if the UI changed; otherwise paste command output.
The gates are the independent review (`.agents/pr-gates.json`) and CI `check`. Each result is ✅, ❌, or unverified.
-->

- **Before:** <failing test, output, or screenshot>
  **After:** <passing test, output, or screenshot>

| Gate               | Result | Evidence                                     |
| ------------------ | ------ | -------------------------------------------- |
| Independent review |        | Number of blocking items; non-blocking items |
| CI `check`         |        | Run result for the head SHA                  |

**Not verified:** <item and who should check it, or "none">

## Merge risk

<!--
Door: two-way if a revert after the merge restores the original state. One-way if traces remain after a revert; give the reason in one line.
One-way examples: storage format migrations, deleted or converted data, public API or settings format changes, changes to a contract others depend on.
Blast radius: name what the change reaches in one word (for example core, a2ui, json-render, ci, docs), then small or large.
When it is one-way and large, a person merges it (AGENTS.md).
-->

**Door:** <two-way / one-way — reason>

**Blast radius:** <one word> · <small / large>
