import { agentRules, type BlockDefinition, toEventValueJsonSchemas } from "@cuikit/core";
import { defineCatalog } from "@json-render/core";
import { schema } from "@json-render/react/schema";

import { toComponentDescription } from "./component-description.js";
import { COMPONENT_EVENT_ACTION, componentEventSchema } from "./component-event.js";

/**
 * The rules that an agent follows for every CUI block. Pass them to `catalog.prompt({ customRules })`,
 * together with the app's own rules if it has any.
 */
export const customRules: string[] = [...agentRules];

const ACTION_DESCRIPTION =
  'Sends the user\'s answer to the host. Bind every event of a CUI component to this action. Params: { event: the name of the bound event, componentId: the key of the element in `elements` }. Inside `repeat`, make componentId unique for each item, for example { "$template": "approval-${id}" }.';

const EVENT_VALUE_NOTE =
  "When the description of a component shows a value for an event, the component adds it to the params as `value`. Do not write `value` yourself.";

function describeAction(definitions: readonly BlockDefinition[]): string {
  const hasValues = definitions.some(
    (definition) => Object.keys(toEventValueJsonSchemas(definition)).length > 0,
  );
  return hasValues ? `${ACTION_DESCRIPTION} ${EVENT_VALUE_NOTE}` : ACTION_DESCRIPTION;
}

const toPlaceholderName = (_name: string, index: number) =>
  index === 0 ? "<ContainerComponent>" : "<ComponentName>";

/**
 * Creates a json-render catalog from CUI blocks or from their definitions.
 *
 * json-render builds the layout examples in a prompt from the first components of a catalog and gives
 * them children. CUI blocks take no children, so `prompt` writes placeholder names there and shows
 * the example of each block in its description.
 *
 * To use it with an app's own catalog, pass the `data.components` and `data.actions` of both
 * catalogs to `defineCatalog`. Put at least two components of the app first, starting with
 * one that accepts children, because json-render builds its layout examples from the first two.
 *
 * In json-render 0.24, `validate` rejects bindings such as `{ "$state": "/title" }` when a catalog
 * has only one component. A catalog with two or more components accepts them.
 */
export function createCatalog(definitions: readonly BlockDefinition[]) {
  const catalog = defineCatalog(schema, {
    components: Object.fromEntries(
      definitions.map((definition) => [
        definition.name,
        {
          description: toComponentDescription(definition),
          props: definition.props,
          events: [...definition.events],
          slots: [],
          example: definition.example,
        },
      ]),
    ),
    actions: {
      [COMPONENT_EVENT_ACTION]: {
        description: describeAction(definitions),
        params: componentEventSchema,
      },
    },
  });
  catalog.prompt = catalog.prompt.bind({
    schema: catalog.schema,
    data: catalog.data,
    actionNames: catalog.actionNames,
    componentNames: catalog.componentNames.map(toPlaceholderName),
  });
  return catalog;
}
