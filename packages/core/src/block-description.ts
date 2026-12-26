import type { BlockDefinition } from "./block-definition.js";

/**
 * Writes the description of a block that the adapters put in the catalog for an agent: the four
 * fields of its guide in the order `does`, `useWhen`, `avoidWhen`, `emits`.
 */
export function toBlockDescription({ guide }: BlockDefinition): string {
  return [
    guide.does,
    `When to use: ${guide.useWhen}`,
    `When not to use: ${guide.avoidWhen}`,
    `Emits ${guide.emits}`,
  ].join(" ");
}
