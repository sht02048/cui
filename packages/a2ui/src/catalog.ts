import type { ReactComponentImplementation } from "@a2ui/react";
import { Catalog } from "@a2ui/web_core";
import type { ComponentDefinition } from "@cuikit/core";

import { toComponentSchema } from "./component-schema.js";
import { implementComponent } from "./react-component.js";

/** Options for {@link createCatalog}. */
export interface CreateCatalogOptions {
  /**
   * Id that agents name in `createSurface`, usually a URI. Use a new id when the list of
   * definitions changes, because an agent takes the id as a fixed set of components.
   */
  catalogId: string;
}

/** What {@link createCatalog} returns. */
export interface CuiCatalog {
  /** A2UI v1.0 catalog for `MessageProcessor`. `catalog.toJson()` is the document to send to an agent. */
  catalog: Catalog<ReactComponentImplementation>;
  /**
   * The components of `catalog`, for an app that adds them to its own catalog. Call `toJson()` on
   * that catalog before its first render: `@a2ui/react` replaces the components when it renders
   * them, and a document created after that lacks their descriptions.
   */
  components: readonly ReactComponentImplementation[];
}

function cacheDocumentBeforeRender(catalog: Catalog<ReactComponentImplementation>) {
  catalog.toJson();
}

/** Creates an A2UI v1.0 catalog and its React components from CUI component definitions. */
export function createCatalog(
  definitions: readonly ComponentDefinition[],
  { catalogId }: CreateCatalogOptions,
): CuiCatalog {
  const schemas = Catalog.fromJson({
    $schema: "https://json-schema.org/draft/2020-12/schema",
    protocolVersion: "1.0",
    catalogId,
    components: Object.fromEntries(
      definitions.map((definition) => [definition.name, toComponentSchema(definition)]),
    ),
  });
  const components = definitions.flatMap((definition) => {
    const api = schemas.components.get(definition.name);
    return api === undefined ? [] : [implementComponent(definition, api)];
  });
  const catalog = schemas.withEntries(components, []);
  cacheDocumentBeforeRender(catalog);
  return { catalog, components };
}
