import { z } from "zod";

export const COMPONENT_EVENT_ACTION = "cuiEvent";

export const componentEventSchema = z.object({
  event: z.string(),
  componentId: z.string(),
});

/**
 * An answer that a user gave through a CUI block: the name of the event, such as `approve`,
 * and the id of its component. Both come from the action params in the spec.
 */
export interface ComponentEvent extends z.output<typeof componentEventSchema> {
  /**
   * What the user entered or picked. It is there only when the block's definition has a schema for
   * the event in `eventValues`, and it matches that schema. It always comes from the block: a
   * `value` that the spec writes is dropped.
   */
  value?: unknown;
}

export class BlockValue {
  constructor(readonly content: unknown) {}
}

export function toComponentEvent(
  params: Readonly<Record<string, unknown>> | undefined,
): ComponentEvent {
  const event = componentEventSchema.parse(params);
  const value = params?.["value"];
  return value instanceof BlockValue ? { ...event, value: value.content } : event;
}
