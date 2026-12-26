import type { ReactNode } from "react";
import type { z } from "zod";

/** What a CUI React component receives. It does not know which renderer it runs in. */
export interface ComponentInput<Props, Event extends string = string> {
  /** Props with every binding resolved and every default filled in. */
  props: Props;
  /** Sends one of the events in the component's definition to the host. */
  emit(this: void, event: Event): void;
}

/** The single definition of a CUI component. The adapters build their catalogs from it. */
export interface ComponentDefinition<
  Props extends z.ZodObject = z.ZodObject,
  Event extends string = string,
> {
  /** Component type that agents write in a message, such as `Approval`. */
  name: string;
  /** Tells an agent what the component is for and when to use it. */
  description: string;
  /** zod 4 schema of the props. */
  props: Props;
  /** Events that carry the user's answer. */
  events: readonly Event[];
  /** Props that an agent can bind to the data model in place of a literal value. */
  bindableProps: readonly (keyof z.output<Props> & string)[];
  /** React implementation. */
  Component(this: void, input: ComponentInput<z.output<Props>, Event>): ReactNode;
}

/** Defines a component and infers its prop and event types from the schema and the event list. */
export function defineComponent<Props extends z.ZodObject, const Event extends string>(
  definition: ComponentDefinition<Props, Event>,
): ComponentDefinition<Props, Event> {
  return definition;
}
