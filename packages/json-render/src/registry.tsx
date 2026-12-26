import type { Block } from "@cuikit/core";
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
  /** Called once for each event that a user triggers in a CUI block. */
  onEvent: (event: ComponentEvent) => void | Promise<void>;
}

/** What {@link createRegistry} returns. Both values are plain records that an app can spread into its own. */
export interface CuiRegistry {
  /** Components for `Renderer` and `JSONUIProvider`. */
  registry: ComponentRegistry;
  /** Action handlers for `JSONUIProvider` or `ActionProvider`. */
  handlers: Record<string, (params: Record<string, unknown>) => Promise<void>>;
}

function toRegistryComponent(block: Block) {
  return function RegistryComponent({ props, emit, loading }: BaseComponentProps<unknown>) {
    const parsed = block.props.safeParse(props);
    if (!parsed.success) {
      if (loading !== true) {
        console.warn(`Invalid props for ${block.name}: ${parsed.error.message}`);
      }
      return null;
    }
    return <block.Component props={parsed.data} emit={emit} />;
  };
}

/**
 * Creates a json-render registry and its action handlers from CUI blocks.
 *
 * When the spec does not bind an event, or binds it with the name of another event, the block
 * sends nothing and logs an error.
 */
export function createRegistry(
  blocks: readonly Block[],
  { onEvent }: CreateRegistryOptions,
): CuiRegistry {
  const { registry, handlers } = defineRegistry(createCatalog(blocks), {
    components: Object.fromEntries(blocks.map((block) => [block.name, toRegistryComponent(block)])),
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
