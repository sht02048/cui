import { z } from "zod";

export const COMPONENT_EVENT_ACTION = "cuiEvent";

export const componentEventSchema = z.object({
  event: z.string(),
  componentId: z.string(),
  value: z.unknown().optional(),
});

/**
 * An answer that a user gave through a CUI block: the name of the event, such as `approve`,
 * and the id of its component. Both come from the action params in the spec.
 *
 * `value` is what the user entered or picked. The block adds it, and it is there only when the
 * block's definition has a schema for the event in `eventValues`. json-render drops a param that is
 * `null`, so a value that can be empty has to be an object with a nullable field.
 */
export type ComponentEvent = z.output<typeof componentEventSchema>;
