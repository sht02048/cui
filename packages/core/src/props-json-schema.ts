import { z } from "zod";

import type { BlockDefinition } from "./block-definition.js";

/**
 * Converts the props of a block to JSON Schema, for renderers that do not accept a zod 4 schema.
 *
 * The result describes what an agent writes, so a prop with a default is not required.
 */
export function toPropsJsonSchema(definition: BlockDefinition) {
  return z.toJSONSchema(definition.props, { io: "input" });
}
