import type { Block, BlockErrorListener } from "@cuikit/core";
import { type ComponentRegistry, defineRegistry } from "@json-render/react";

import { toBlockRenderer } from "./block-renderer.js";
import { createCatalog } from "./catalog.js";
import {
  COMPONENT_EVENT_ACTION,
  type ComponentEvent,
  toComponentEvent,
} from "./component-event.js";

/** Options for {@link createRegistry}. */
export interface CreateRegistryOptions {
  /** Called once for each event that a user triggers in a CUI block. */
  onEvent: (event: ComponentEvent) => void | Promise<void>;
  /**
   * Called when a block cannot be shown: its props are missing or invalid although `Renderer` is
   * not `loading`, or its component threw. The same error of a block on the screen is reported
   * once.
   *
   * json-render does not tell a component its own key, so `id` is the `componentId` that the spec
   * passes to `cuiEvent`. It is `undefined` when the spec does not bind an event of the block or
   * the id cannot be resolved.
   */
  onError?: BlockErrorListener;
}

/** What {@link createRegistry} returns. Both values are plain records that an app can spread into its own. */
export interface CuiRegistry {
  /** Components for `Renderer` and `JSONUIProvider`. */
  registry: ComponentRegistry;
  /** Action handlers for `JSONUIProvider` or `ActionProvider`. */
  handlers: Record<string, (params: Record<string, unknown>) => Promise<void>>;
}

/**
 * Creates a json-render registry and its action handlers from CUI blocks.
 *
 * When the spec does not bind an event, or binds it with the name of another event, the block
 * sends nothing and logs an error.
 *
 * Pass `loading` to `Renderer` while the spec streams. A block then shows a placeholder until its
 * required props arrive. Without `loading`, every spec counts as complete.
 */
export function createRegistry(
  blocks: readonly Block[],
  { onEvent, onError }: CreateRegistryOptions,
): CuiRegistry {
  const { handlers } = defineRegistry(createCatalog(blocks), {
    actions: {
      [COMPONENT_EVENT_ACTION]: async (params) => {
        await onEvent(toComponentEvent(params));
      },
    },
  });
  return {
    registry: Object.fromEntries(
      blocks.map((block) => [block.name, toBlockRenderer(block, onError)]),
    ),
    handlers: handlers(
      () => undefined,
      () => ({}),
    ),
  };
}
