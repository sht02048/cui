import { z } from "zod";

import type { BlockDefinition } from "./block-definition.js";

/** zod 4 schemas of the values that events carry, by event name. */
export type EventValueSchemas<Event extends string = string> = {
  readonly [Name in Event]?: z.ZodType;
};

/**
 * Arguments of a block's `emit`: the event name, followed by a value only when the definition has a
 * schema for that event in `eventValues`.
 */
export type EmitArguments<Event extends string, Values> = {
  [Name in Event]: string extends Name
    ? [event: Name, value?: unknown]
    : Name extends keyof Values
      ? Values[Name] extends z.ZodType
        ? [event: Name, value: z.input<Values[Name]>]
        : [event: Name]
      : [event: Name];
}[Event];

export function findEventValueProblems({ events, eventValues = {} }: BlockDefinition): string[] {
  return Object.entries(eventValues).flatMap(([event, schema]) => {
    if (!events.includes(event)) {
      return [`\`eventValues.${event}\` is not in \`events\`.`];
    }
    try {
      z.toJSONSchema(schema ?? z.unknown());
      return [];
    } catch (error) {
      return [`\`eventValues.${event}\` has no JSON Schema: ${String(error)}`];
    }
  });
}

/**
 * Converts the values that a block's events carry to JSON Schema, by event name. Events without a
 * value are left out.
 *
 * The result describes what the host receives, so a field with a default is always there.
 */
export function toEventValueJsonSchemas({ eventValues = {} }: BlockDefinition) {
  return Object.fromEntries(
    Object.entries(eventValues).flatMap(([event, schema]) => {
      if (schema === undefined) {
        return [];
      }
      const { $schema: _dialect, ...jsonSchema } = z.toJSONSchema(schema);
      return [[event, jsonSchema]];
    }),
  );
}
