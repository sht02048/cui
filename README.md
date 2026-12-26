# CUI

CUI is a library of chat UI components for AI agents. Each component is defined once and works in both [A2UI](https://a2ui.org) and [json-render](https://json-render.dev), so an agent can send the same chat UI in either format.

## Packages

| Package               | Role                                               |
| --------------------- | -------------------------------------------------- |
| `@cuikit/core`        | Component definitions and React components         |
| `@cuikit/a2ui`        | Adapter that exposes the components to A2UI        |
| `@cuikit/json-render` | Adapter that exposes the components to json-render |

## Use with json-render

```tsx
import { approval } from "@cuikit/core";
import { createCatalog, createRegistry } from "@cuikit/json-render";
import { JSONUIProvider, Renderer } from "@json-render/react";

const catalog = createCatalog([approval]);
const { registry, handlers } = createRegistry([approval], {
  onEvent: ({ event, componentId }) => console.log(event, componentId),
});

<JSONUIProvider registry={registry} handlers={handlers}>
  <Renderer spec={spec} registry={registry} />
</JSONUIProvider>;
```

json-render does not tell a component its own key, so the spec binds each event to the `cuiEvent` action and passes the event name and the component id as params. `catalog.prompt()` tells the agent to do this. If an event has no binding, or its binding names another event, the component sends nothing and logs an error. Inside `repeat`, every item has the same key, so give each one its own id, for example `{ "$template": "approval-${id}" }`.

```json
{
  "root": "deploy-approval",
  "elements": {
    "deploy-approval": {
      "type": "Approval",
      "props": { "title": "Deploy to production?", "status": "pending" },
      "children": [],
      "on": {
        "approve": {
          "action": "cuiEvent",
          "params": { "event": "approve", "componentId": "deploy-approval" }
        },
        "decline": {
          "action": "cuiEvent",
          "params": { "event": "decline", "componentId": "deploy-approval" }
        }
      }
    }
  }
}
```

To add the components to an app that has its own catalog, merge the records:

```ts
const merged = defineCatalog(schema, {
  components: { ...appCatalog.data.components, ...catalog.data.components },
  actions: { ...appCatalog.data.actions, ...catalog.data.actions },
});
const mergedRegistry = { ...appRegistry, ...registry };
const mergedHandlers = { ...appHandlers, ...handlers };
```

In json-render 0.24, `catalog.validate()` rejects bindings such as `{ "$state": "/title" }` when the catalog has only one component. Rendering is not affected, and a catalog with two or more components accepts them.

## Status

Pre-release. The packages are not published to npm. `Approval` is the first component, and it works in json-render. The A2UI adapter is still empty.

To work on CUI, see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
