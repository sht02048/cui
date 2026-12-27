import type { ReactNode } from "react";
import type { z } from "zod";

import type { BlockState } from "./block-state.js";
import {
  type EmitArguments,
  type EventValueSchemas,
  findEventValueProblems,
} from "./event-value.js";

/** Tells an agent when to use a block. Every field is required and must not be blank. */
export interface BlockGuide {
  /** What the block does, as one sentence. */
  does: string;
  /** The situation in which an agent should send the block. */
  useWhen: string;
  /** The situation in which an agent should not send the block, and what to use instead. */
  avoidWhen: string;
  /** What the block sends back when the user answers. Continues a sentence that starts with "Emits". */
  emits: string;
}

/**
 * The part of a block that agents see. It lives in the block's schema file, which does not import
 * React, so a server can build a prompt from it.
 */
export interface BlockDefinition<
  Props extends z.ZodObject = z.ZodObject,
  Event extends string = string,
  Values extends EventValueSchemas<Event> = EventValueSchemas<Event>,
> {
  /** Component type that agents write in a message, such as `Approval`. */
  name: string;
  /** Tells an agent what the block is for and when to use it. */
  guide: BlockGuide;
  /** zod 4 schema of the props. */
  props: Props;
  /** Events that carry the user's answer. */
  events: readonly Event[];
  /**
   * zod 4 schema of the value that an event carries, by event name, such as the text that the user
   * edited. An event that is not listed here sends only its name. JSON Schema must be able to express
   * the schema, so it cannot hold a transform or a date, and
   * its checks must be synchronous.
   */
  eventValues?: Values;
  /** Props that an agent can bind to the data model in place of a literal value. */
  bindableProps: readonly (keyof z.output<Props> & string)[];
  /**
   * Props that must have a value before the block can show its content. Until then the block is
   * `streaming`.
   */
  requiredForRender: readonly (keyof z.output<Props> & string)[];
  /** One set of props that is valid for `props`, written as an agent would send it. */
  example: z.input<Props>;
}

interface BlockEmitter<Event extends string, Values> {
  /**
   * Sends one of the events in the block's definition to the host. An event with a schema in
   * `eventValues` takes its value as the second argument. A value that does not match the schema is
   * not sent, and an error is logged.
   */
  emit(this: void, ...args: EmitArguments<Event, Values>): void;
}

interface ReadyBlockInput<Props, Event extends string, Values> extends BlockEmitter<Event, Values> {
  /** The props are complete and valid. */
  state: "ready";
  /** Props with every binding resolved and every default filled in. */
  props: Props;
}

interface UnreadyBlockInput<
  State extends BlockState,
  Event extends string,
  Values,
> extends BlockEmitter<Event, Values> {
  /** `streaming`: show a placeholder. `invalid`: say that the block cannot be shown. */
  state: State;
  /** There are no props until the block is `ready`. */
  props: undefined;
}

/**
 * What the React component of a block receives. It does not know which renderer it runs in. Check
 * `state` first: `props` has a value only when the state is `ready`.
 */
export type BlockInput<Props, Event extends string = string, Values = Record<never, never>> =
  | ReadyBlockInput<Props, Event, Values>
  | UnreadyBlockInput<"streaming", Event, Values>
  | UnreadyBlockInput<"invalid", Event, Values>;

/** A block definition together with its React component. The adapters take a list of blocks. */
export interface Block<
  Props extends z.ZodObject = z.ZodObject,
  Event extends string = string,
  Values extends EventValueSchemas<Event> = EventValueSchemas<Event>,
> extends BlockDefinition<Props, Event, Values> {
  /** React implementation. */
  Component(this: void, input: BlockInput<z.output<Props>, Event, Values>): ReactNode;
}

function findProblems(definition: BlockDefinition): string[] {
  const { guide, props, example } = definition;
  const blankFields = Object.entries({
    does: guide.does,
    useWhen: guide.useWhen,
    avoidWhen: guide.avoidWhen,
    emits: guide.emits,
  }).flatMap(([field, text]) => (text.trim() === "" ? [`\`guide.${field}\` is blank.`] : []));
  const parsed = props.safeParse(example);
  const wrongExample = parsed.success
    ? []
    : [`\`example\` does not match \`props\`: ${parsed.error.message}`];
  return [...blankFields, ...findEventValueProblems(definition), ...wrongExample];
}

/**
 * Defines what agents see of a block and infers the types of its props, events, and event values
 * from the schemas and the event list.
 *
 * Throws when a field of the guide is blank, `eventValues` names an event that is not in `events` or
 * has a schema that JSON Schema cannot express, or the example does not match the props schema.
 */
export function defineBlock<
  Props extends z.ZodObject,
  const Event extends string,
  Values extends EventValueSchemas<Event> = Record<never, never>,
>(definition: BlockDefinition<Props, Event, Values>): BlockDefinition<Props, Event, Values> {
  const problems = findProblems(definition);
  if (problems.length > 0) {
    throw new Error(`Invalid definition of ${definition.name}: ${problems.join(" ")}`);
  }
  return definition;
}

/** Adds the React component to a block definition. */
export function implementBlock<
  Props extends z.ZodObject,
  Event extends string,
  Values extends EventValueSchemas<Event>,
>(
  definition: BlockDefinition<Props, Event, Values>,
  Component: (this: void, input: BlockInput<z.output<Props>, Event, Values>) => ReactNode,
): Block<Props, Event, Values> {
  return { ...definition, Component };
}
