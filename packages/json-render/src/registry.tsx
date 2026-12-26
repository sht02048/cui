import type { ComponentDefinition } from "@cuikit/core";
import {
  type BaseComponentProps,
  type ComponentRegistry,
  defineRegistry,
} from "@json-render/react";

import { createCatalog } from "./catalog.js";
import {
  COMPONENT_EVENT_ACTION,
  type ComponentEvent,
  componentEventSchema,
} from "./component-event.js";
import { withBindingCheck } from "./event-binding.js";

/** Options for {@link createRegistry}. */
export interface CreateRegistryOptions {
  /** Called once for each event that a user triggers in a CUI component. */
  onEvent: (event: ComponentEvent) => void | Promise<void>;
}

/** What {@link createRegistry} returns. Both values are plain records that an app can spread into its own. */
export interface CuiRegistry {
  /** Components for `Renderer` and `JSONUIProvider`. */
  registry: ComponentRegistry;
  /** Action handlers for `JSONUIProvider` or `ActionProvider`. */
  handlers: Record<string, (params: Record<string, unknown>) => Promise<void>>;
}

function toRegistryComponent(definition: ComponentDefinition) {
  return function RegistryComponent({ props, emit, loading }: BaseComponentProps<unknown>) {
    const parsed = definition.props.safeParse(props);
    if (!parsed.success) {
      if (loading !== true) {
        console.warn(`Invalid props for ${definition.name}: ${parsed.error.message}`);
      }
      return null;
    }
    return <definition.Component props={parsed.data} emit={emit} />;
  };
}

/**
 * Creates a json-render registry and its action handlers from CUI component definitions.
 *
 * When the spec does not bind an event, or binds it with the name of another event, the component
 * sends nothing and logs an error.
 */
export function createRegistry(
  definitions: readonly ComponentDefinition[],
  { onEvent }: CreateRegistryOptions,
): CuiRegistry {
  const { registry, handlers } = defineRegistry(createCatalog(definitions), {
    components: Object.fromEntries(
      definitions.map((definition) => [definition.name, toRegistryComponent(definition)]),
    ),
    actions: {
      [COMPONENT_EVENT_ACTION]: async (params) => {
        await onEvent(componentEventSchema.parse(params));
      },
    },
  });
  return {
    registry: Object.fromEntries(
      Object.entries(registry).map(([name, Component]) => [name, withBindingCheck(Component)]),
    ),
    handlers: handlers(
      () => undefined,
      () => ({}),
    ),
  };
}
