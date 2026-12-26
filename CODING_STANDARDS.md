# Coding standards

This document is read at the review stage. The independent review compares a pull request's diff against these rules.

- A violation does not block the merge. The reviewer reports it as a non-blocking item and cites the rule title.
- The rules apply only to lines the diff writes or changes. Do not ask for fixes in existing code. Lines that show up as added because a file was moved or renamed count as existing code.
- Add a rule only when all of these hold: lint, format, and typecheck cannot catch it; it has come up at least twice in review findings or CI failures; and it can be judged from the diff and a repository search alone.
- There is no review history yet, so the first rules are only those with clear grounds in the research decisions.
- When a rule can become a lint rule, move it there and delete it here.
- Working rules that are in `AGENTS.md` are not repeated here.

Names in the examples are illustrative.

## Define component props once, in `@cuikit/core`, with zod 4

Each component's props have one definition: a zod 4 schema in `@cuikit/core`. The adapters build their catalogs from that definition and do not write the props again.

```ts
// Avoid: the adapter writes the props again
const catalog = defineCatalog(schema, {
  components: { Notice: { props: z.object({ title: z.string() }) } },
});

// Prefer: the adapter reads the definition from @cuikit/core
import { noticeDefinition } from "@cuikit/core";

const catalog = defineCatalog(schema, {
  components: { Notice: { props: noticeDefinition.props } },
});
```

Why: when the two formats have separate definitions, a change reaches only one of them.

Grounds: MIN-175

## The A2UI adapter does not import zod

Convert the zod 4 schema in the definition to JSON Schema with `z.toJSONSchema()`, and pass the converted value to `Catalog.fromJson`. The conversion lives in `@cuikit/core`, so `@cuikit/a2ui` needs no zod import.

```ts
// Avoid: a zod 4 schema goes straight into the A2UI catalog
import { z } from "zod";

const catalog = new Catalog("https://example.com/catalog", "0.9", [
  { name: "Notice", schema: z.object({ title: z.string() }) },
]);

// Prefer: toPropsJsonSchema() in @cuikit/core calls z.toJSONSchema()
import { noticeDefinition, toPropsJsonSchema } from "@cuikit/core";

const catalog = Catalog.fromJson({
  catalogId: "https://example.com/catalog",
  components: { Notice: toPropsJsonSchema(noticeDefinition) },
});
```

Why: `@a2ui/web_core` uses its own copy of zod 3, and a zod 4 schema passed to it directly produces an empty JSON Schema without an error.

Grounds: MIN-178

## Do not use reserved prop names

Do not name a component prop `id`, `component`, `child`, `children`, `checks`, `accessibility`, `metadata`, or `catalogId`.

```ts
// Avoid
const props = z.object({ id: z.string(), metadata: z.string() });

// Prefer
const props = z.object({ messageId: z.string(), caption: z.string() });
```

Why: these names collide with the reserved keys of an A2UI component object.

Grounds: MIN-175

## Keep enums that come from A2UI or json-render open to unknown values

Do not close a union over the values seen so far. Leave room for unknown values in the type, and send them to a safe default when handling them.

```ts
// Avoid: a new upstream value fails to parse or falls through a branch
type TextVariant = "body" | "caption";

// Prefer
type TextVariant = "body" | "caption" | (string & {});

const textStyle = (variant: TextVariant) => (variant === "caption" ? "caption" : "body");
```

Why: the 0.x upstreams add values without notice.

Grounds: the same rule in Ganger's `CODING_STANDARDS.md`, MIN-177
