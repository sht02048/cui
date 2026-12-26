import { z } from "zod";

export const COMPONENT_EVENT_ACTION = "cuiEvent";

export const componentEventSchema = z.object({
  event: z.string(),
  componentId: z.string(),
});

/**
 * An answer that a user gave through a CUI component: the name of the event, such as `approve`,
 * and the id of the component. Both come from the action params in the spec.
 */
export type ComponentEvent = z.output<typeof componentEventSchema>;
