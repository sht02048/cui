# Coding standards

This document is read at the review stage. The independent review compares a pull request's diff against these rules.

- A violation does not block the merge. The reviewer reports it as a non-blocking item and cites the rule title.
- The rules apply only to lines the diff writes or changes. Do not ask for fixes in existing code. Lines that show up as added because a file was moved or renamed count as existing code.
- Add a rule only when all of these hold: lint, format, and typecheck cannot catch it; it has come up at least twice in review findings or CI failures; and it can be judged from the diff and a repository search alone.
- There is no review history yet, so the first rules are only those with clear grounds in the research decisions.
- When a rule can become a lint rule, move it there and delete it here.
- Working rules that are in `AGENTS.md` are not repeated here.

Names in the examples are illustrative.

## Define block props once, in the block's schema file, with zod 4

Each block's props have one definition: a zod 4 schema in the block's schema file. The adapters build their catalogs from that definition and do not write the props again.

```ts
// Avoid: the adapter writes the props again
const catalog = defineCatalog(schema, {
  components: { Notice: { props: z.object({ title: z.string() }) } },
});

// Prefer: the adapter reads the definition it receives
const toCatalog = (definition: BlockDefinition) =>
  defineCatalog(schema, {
    components: { [definition.name]: { props: definition.props } },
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
import { toPropsJsonSchema } from "@cuikit/core";

const catalog = Catalog.fromJson({
  catalogId: "https://example.com/catalog",
  components: { Notice: toPropsJsonSchema(noticeDefinition) },
});
```

Why: `@a2ui/web_core` uses its own copy of zod 3, and a zod 4 schema passed to it directly produces an empty JSON Schema without an error.

Grounds: MIN-178

## Do not use reserved prop names

Do not name a block prop `id`, `component`, `child`, `children`, `checks`, `accessibility`, `metadata`, or `catalogId`.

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

## Fill in all four fields of a block's guide

Give `does`, `useWhen`, `avoidWhen`, and `emits` each their own content. `avoidWhen` names the situation and what to use instead. `emits` names the events. Do not repeat one field in another or write a placeholder.

```ts
// Avoid: the fields are filled in but say nothing new
const guide = {
  does: "Shows a notice.",
  useWhen: "When you want to show a notice.",
  avoidWhen: "N/A",
  emits: "Events.",
};

// Prefer
const guide = {
  does: "Shows one message that the user can dismiss.",
  useWhen: "The user should know about a result but does not have to act on it.",
  avoidWhen: "When the user must agree before you continue, use an approval instead.",
  emits: "`dismiss`.",
};
```

Why: an agent picks a block from this text alone. `defineBlock` rejects a blank field, but it cannot tell whether the text helps.

Grounds: MIN-200

## A block's schema file does not import React

Keep React, the view file, and anything that imports them out of `<block>.schema.ts`. The component goes in the view file, which imports the definition.

```ts
// Avoid: notice.schema.ts pulls in the view
import { Notice } from "./notice.js";

// Prefer: notice.tsx imports the definition from the schema file
import { noticeDefinition } from "./notice.schema.js";

export const notice = implementBlock(noticeDefinition, Notice);
```

Why: a server builds the agent's prompt from the schema files, and it should not have to load React for that.

Grounds: MIN-200

## The schema that agents see has meanings, not looks

Do not put a color, a class name, a `style`, or a size number in a block's props. Offer a value that says what the content means, and let the block's CSS decide how it looks.

```ts
// Avoid
const props = z.object({ color: z.string(), className: z.string(), width: z.number() });

// Prefer
const props = z.object({ tone: z.enum(["default", "danger"]) });
```

Why: an agent does not know the host's theme, so a look that it picks breaks the host's design and dark mode.

Grounds: MIN-200
