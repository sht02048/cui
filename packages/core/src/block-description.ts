import type { BlockDefinition } from "./block-definition.js";

/** Writes the description of a block that the adapters put in the catalog for an agent. */
export function toBlockDescription({ guide }: BlockDefinition): string {
  return `${guide.does} Emits ${guide.emits}`;
}
