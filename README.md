# CUI

CUI is a library of chat UI components for AI agents. Each component is defined once and works in both [A2UI](https://a2ui.org) and [json-render](https://json-render.dev), so an agent can send the same chat UI in either format.

## Packages

| Package               | Role                                               |
| --------------------- | -------------------------------------------------- |
| `@cuikit/core`        | Component definitions and React components         |
| `@cuikit/a2ui`        | Adapter that exposes the components to A2UI        |
| `@cuikit/json-render` | Adapter that exposes the components to json-render |

## Use with A2UI

The adapter supports A2UI v1.0. It does not support v0.9.1 or earlier.

```tsx
import { A2uiSurface } from "@a2ui/react";
import { MessageProcessor } from "@a2ui/web_core";
import { createCatalog } from "@cuikit/a2ui";
import { approval } from "@cuikit/core";

const { catalog, components } = createCatalog([approval], {
  catalogId: "https://example.com/catalogs/chat/v1.json",
});
const processor = new MessageProcessor([catalog], ({ name, sourceComponentId }) =>
  console.log(name, sourceComponentId),
);
processor.processMessages(messages);

const surface = processor.getSurface("chat");
surface && <A2uiSurface surface={surface} />;
```

Send `catalog.toJson()` to the agent. The agent then sends messages such as these:

```json
[
  {
    "version": "1.0",
    "createSurface": {
      "surfaceId": "chat",
      "catalogId": "https://example.com/catalogs/chat/v1.json"
    }
  },
  {
    "version": "1.0",
    "updateComponents": {
      "surfaceId": "chat",
      "components": [
        {
          "id": "root",
          "component": "Approval",
          "title": { "@path": "/title" },
          "status": "pending"
        }
      ]
    }
  },
  {
    "version": "1.0",
    "updateDataModel": {
      "surfaceId": "chat",
      "path": "/",
      "value": { "title": "Deploy to production?" }
    }
  }
]
```

A button sends an A2UI action whose `name` is the event, such as `approve`, and whose `sourceComponentId` is the component id. The agent does not bind events. Inside a list template every item has the same component id, so the action also carries the item's place in the data model, for example `"context": { "dataPath": "/items/1" }`. A component whose bound title has no value yet shows nothing until the value arrives.

To use the components together with the A2UI Basic catalog, derive one catalog from both:

```ts
import { basicCatalog } from "@a2ui/web_core/catalogs/basic/v1";

const appCatalog = basicCatalog.derive({
  catalogId: "https://example.com/catalogs/app/v1.json",
  components: [...basicCatalog.components.keys(), ...components],
});
const appDocument = appCatalog.toJson();
```

Call `toJson()` on a derived catalog before its first render. `@a2ui/react` 0.17 replaces the components when it renders them, and a document created after that lacks their descriptions. `createCatalog` does this for its own catalog.

### zod 3 and zod 4

CUI defines props with zod 4, and A2UI uses its own copy of zod 3. The adapter passes JSON Schema between them, so the two versions never mix at run time. `@a2ui/react` lists `zod@^3.25.76` both as a dependency and as a peer dependency. In a project that has zod 4, pnpm reports an unmet peer and links `@a2ui/react` to zod 4, and then its types do not match those of `@a2ui/web_core`. Remove the peer in `pnpm-workspace.yaml`, as this repository does, so that `@a2ui/react` uses its own zod 3:

```yaml
overrides:
  "@a2ui/react>zod:peer": "-"
```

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

Pre-release. The packages are not published to npm. `Approval` is the first component, and it works in both A2UI and json-render.

To work on CUI, see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
