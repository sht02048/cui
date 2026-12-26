import { type BlockDefinition, toBlockDescription } from "@cuikit/core";
import { defineCatalog } from "@json-render/core";
import { schema } from "@json-render/react/schema";

import { COMPONENT_EVENT_ACTION, componentEventSchema } from "./component-event.js";

/**
 * Creates a json-render catalog from CUI blocks or from their definitions.
 *
 * To use it with an app's own catalog, pass the `data.components` and `data.actions` of both
 * catalogs to `defineCatalog`.
 *
 * In json-render 0.24, `validate` rejects bindings such as `{ "$state": "/title" }` when a catalog
 * has only one component. A catalog with two or more components accepts them.
 */
export function createCatalog(definitions: readonly BlockDefinition[]) {
  return defineCatalog(schema, {
    components: Object.fromEntries(
      definitions.map((definition) => [
        definition.name,
        {
          description: toBlockDescription(definition),
          props: definition.props,
          events: [...definition.events],
          slots: [],
        },
      ]),
    ),
    actions: {
      [COMPONENT_EVENT_ACTION]: {
        description:
          'Sends the user\'s answer to the host. Bind every event of a CUI component to this action. Params: { event: the name of the bound event, componentId: the key of the element in `elements` }. Inside `repeat`, make componentId unique for each item, for example { "$template": "approval-${id}" }.',
        params: componentEventSchema,
      },
    },
  });
}
