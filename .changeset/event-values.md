---
"@cuikit/core": minor
"@cuikit/a2ui": minor
"@cuikit/json-render": minor
---

Let an event of a block carry a value. `defineBlock` takes a zod 4 schema for each event in `eventValues`, and `emit` takes the value as its second argument. A2UI hosts read it from `context.value` of the action, and json-render hosts from `value` in `onEvent`. Agents see the shape of each value as JSON Schema. A value that does not match its schema is not sent, and an error is logged. Events without a schema work as before.
