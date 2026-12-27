import type { ReactCatalogComponent, ReactComponentImplementation } from "@a2ui/react";
import { Catalog, type MessageProcessor, type Subscription } from "@a2ui/web_core";
import type { Block, BlockErrorListener } from "@cuikit/core";

import { createBlockReporter } from "./block-reporter.js";
import { toComponentSchema } from "./component-schema.js";
import { toInstructions } from "./instructions.js";
import { implementComponent } from "./react-component.js";
import { connectRejections } from "./rejected-blocks.js";

/** Options for {@link createCatalog}. */
export interface CreateCatalogOptions {
  /**
   * Id that agents name in `createSurface`, usually a URI. Use a new id when the list of
   * blocks changes, because an agent takes the id as a fixed set of components.
   */
  catalogId: string;
  /**
   * Called when a block cannot be shown: the surface stopped streaming and its props are missing
   * or invalid, A2UI rejected its message, or its component threw. The same error of the same
   * block on a surface is reported once. To hear about rejected messages, also call `connect`.
   *
   * Errors that the block finds itself also go to `surface.onError`, with the code
   * `VALIDATION_FAILED` or `RENDER_FAILED`, next to the errors that A2UI reports there.
   */
  onError?: BlockErrorListener;
}

/** What {@link createCatalog} returns. */
export interface CuiCatalog {
  /**
   * A2UI v1.0 catalog for `MessageProcessor`. `catalog.toJson()` is the document to send to an agent.
   * Its `instructions` hold the rules for every CUI block, the shape of each value that an event
   * carries, and one example message for each block.
   */
  catalog: Catalog<ReactComponentImplementation>;
  /**
   * The components of `catalog`, for an app that adds them to its own catalog. Call `toJson()` on
   * that catalog before its first render: `@a2ui/react` replaces the components when it renders
   * them, and a document created after that lacks their descriptions. A derived catalog has no
   * instructions of its own, so pass `catalog.instructions` to `derive`.
   */
  components: readonly ReactComponentImplementation[];
  /**
   * Listens for messages that `processor` rejects because of a CUI block, passes them to
   * `onError` at once, and shows the block in its place: a placeholder while the surface streams,
   * then the `invalid` state. Call it before the processor receives messages.
   *
   * A2UI still rejects the whole message. A block that is already on the surface keeps its last
   * valid props.
   */
  connect<T extends ReactCatalogComponent>(
    this: void,
    processor: MessageProcessor<T>,
  ): Subscription;
}

function cacheDocumentBeforeRender(catalog: Catalog<ReactComponentImplementation>) {
  catalog.toJson();
}

/** Creates an A2UI v1.0 catalog and its React components from CUI blocks. */
export function createCatalog(
  blocks: readonly Block[],
  { catalogId, onError }: CreateCatalogOptions,
): CuiCatalog {
  const schemas = Catalog.fromJson({
    $schema: "https://json-schema.org/draft/2020-12/schema",
    protocolVersion: "1.0",
    catalogId,
    instructions: toInstructions(blocks),
    components: Object.fromEntries(blocks.map((block) => [block.name, toComponentSchema(block)])),
  });
  const reporter = createBlockReporter(onError);
  const components = blocks.flatMap((block) => {
    const api = schemas.components.get(block.name);
    return api === undefined ? [] : [implementComponent(block, api, reporter)];
  });
  const catalog = schemas.withEntries(components, []);
  cacheDocumentBeforeRender(catalog);
  return {
    catalog,
    components,
    connect: (processor) => connectRejections(processor, components, reporter),
  };
}
