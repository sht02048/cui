import type { ComponentDefinition } from "@cuikit/core";
import { defineCatalog } from "@json-render/core";
import { schema } from "@json-render/react/schema";

import { COMPONENT_EVENT_ACTION, componentEventSchema } from "./component-event.js";

/**
 * Creates a json-render catalog from CUI component definitions.
 *
 * To use it with an app's own catalog, pass the `data.components` and `data.actions` of both
 * catalogs to `defineCatalog`.
 */
export function createCatalog(definitions: readonly ComponentDefinition[]) {
  return defineCatalog(schema, {
    components: Object.fromEntries(
      definitions.map(({ name, description, props, events }) => [
        name,
        { description, props, events: [...events], slots: [] },
      ]),
    ),
    actions: {
      [COMPONENT_EVENT_ACTION]: {
        description:
          "Sends the user's answer to the host. Bind every event of a CUI component to this action. Params: { event: the name of the bound event, componentId: the key of the element in `elements` }.",
        params: componentEventSchema,
      },
    },
  });
}
