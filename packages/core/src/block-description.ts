import type { BlockDefinition } from "./block-definition.js";
import { toEventValueJsonSchemas } from "./event-value.js";

/**
 * Writes the description of a block that the adapters put in the catalog for an agent: the four
 * fields of its guide in the order `does`, `useWhen`, `avoidWhen`, `emits`, then the JSON Schema of
 * each value that an event carries.
 */
export function toBlockDescription(definition: BlockDefinition): string {
  const { guide } = definition;
  return [
    guide.does,
    `When to use: ${guide.useWhen}`,
    `When not to use: ${guide.avoidWhen}`,
    `Emits ${guide.emits}`,
    ...Object.entries(toEventValueJsonSchemas(definition)).map(
      ([event, schema]) => `Value of \`${event}\` as JSON Schema: ${JSON.stringify(schema)}.`,
    ),
  ].join(" ");
}
