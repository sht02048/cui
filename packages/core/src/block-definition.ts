import type { ReactNode } from "react";
import type { z } from "zod";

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
> {
  /** Component type that agents write in a message, such as `Approval`. */
  name: string;
  /** Tells an agent what the block is for and when to use it. */
  guide: BlockGuide;
  /** zod 4 schema of the props. */
  props: Props;
  /** Events that carry the user's answer. */
  events: readonly Event[];
  /** Props that an agent can bind to the data model in place of a literal value. */
  bindableProps: readonly (keyof z.output<Props> & string)[];
  /** Props that must have a value before the block can show its content. */
  requiredForRender: readonly (keyof z.output<Props> & string)[];
  /** One set of props that is valid for `props`, written as an agent would send it. */
  example: z.input<Props>;
}

/** What the React component of a block receives. It does not know which renderer it runs in. */
export interface BlockInput<Props, Event extends string = string> {
  /** Props with every binding resolved and every default filled in. */
  props: Props;
  /** Sends one of the events in the block's definition to the host. */
  emit(this: void, event: Event): void;
}

/** A block definition together with its React component. The adapters take a list of blocks. */
export interface Block<
  Props extends z.ZodObject = z.ZodObject,
  Event extends string = string,
> extends BlockDefinition<Props, Event> {
  /** React implementation. */
  Component(this: void, input: BlockInput<z.output<Props>, Event>): ReactNode;
}

function findProblems({ guide, props, example }: BlockDefinition): string[] {
  const blankFields = Object.entries({
    does: guide.does,
    useWhen: guide.useWhen,
    avoidWhen: guide.avoidWhen,
    emits: guide.emits,
  }).flatMap(([field, text]) => (text.trim() === "" ? [`\`guide.${field}\` is blank.`] : []));
  const parsed = props.safeParse(example);
  return parsed.success
    ? blankFields
    : [...blankFields, `\`example\` does not match \`props\`: ${parsed.error.message}`];
}

/**
 * Defines what agents see of a block and infers its prop and event types from the schema and the
 * event list.
 *
 * Throws when a field of the guide is blank or the example does not match the props schema.
 */
export function defineBlock<Props extends z.ZodObject, const Event extends string>(
  definition: BlockDefinition<Props, Event>,
): BlockDefinition<Props, Event> {
  const problems = findProblems(definition);
  if (problems.length > 0) {
    throw new Error(`Invalid definition of ${definition.name}: ${problems.join(" ")}`);
  }
  return definition;
}

/** Adds the React component to a block definition. */
export function implementBlock<Props extends z.ZodObject, Event extends string>(
  definition: BlockDefinition<Props, Event>,
  Component: (this: void, input: BlockInput<z.output<Props>, Event>) => ReactNode,
): Block<Props, Event> {
  return { ...definition, Component };
}
