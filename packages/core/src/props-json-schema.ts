import { z } from "zod";

import type { ComponentDefinition } from "./component-definition.js";

/**
 * Converts the props of a component to JSON Schema, for renderers that do not accept a zod 4 schema.
 *
 * The result describes what an agent writes, so a prop with a default is not required.
 */
export function toPropsJsonSchema(definition: ComponentDefinition) {
  return z.toJSONSchema(definition.props, { io: "input" });
}
