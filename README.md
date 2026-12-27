# CUI

CUI is a library of chat UI blocks that AI agents send: one block per moment in a conversation, rendered the same in A2UI and json-render.

**When to use:** you are adding [A2UI](https://a2ui.org) or [json-render](https://json-render.dev) to a chat app, and the agent has to get an answer from the user or show a result. **When not to:** for ordinary app screens, such as a dashboard or settings, use the [A2UI Basic catalog](https://a2ui.org/concepts/catalogs/) or the [shadcn components of json-render](https://json-render.dev/docs/api/shadcn) instead.

**What you get** depends on who you are:

- **Users** see the same shape every time, so they know at once what to answer. After the answer, the block shrinks to one line, which keeps the chat history short.
- **Agents** name one block instead of assembling parts, which takes fewer tokens and leaves less room for mistakes. Each block has a guide that tells the agent when to use it.
- **Host developers** copy the source with one command and edit it directly. `--cui-*` tokens set the theme, and Tailwind and shadcn are not needed. The UI stays the same if you switch between A2UI and json-render.

## One block instead of nine parts

An agent wants to ask before it deploys. With A2UI Basic, it assembles nine parts every time, and the buttons are still there after the user answers:

```json
{
  "version": "1.0",
  "updateComponents": {
    "surfaceId": "chat",
    "components": [
      { "id": "root", "component": "Card", "child": "content" },
      {
        "id": "content",
        "component": "Column",
        "children": ["title", "description", "actions"]
      },
      { "id": "title", "component": "Text", "text": "Deploy to production?" },
      { "id": "description", "component": "Text", "text": "This replaces the running version." },
      { "id": "actions", "component": "Row", "children": ["approve", "decline"] },
      {
        "id": "approve",
        "component": "Button",
        "child": "approve_label",
        "variant": "primary",
        "action": { "event": { "name": "approve" } }
      },
      { "id": "approve_label", "component": "Text", "text": "Deploy" },
      {
        "id": "decline",
        "component": "Button",
        "child": "decline_label",
        "action": { "event": { "name": "decline" } }
      },
      { "id": "decline_label", "component": "Text", "text": "Not now" }
    ]
  }
}
```

With CUI, it sends one `Approval`:

```json
{
  "version": "1.0",
  "updateComponents": {
    "surfaceId": "chat",
    "components": [
      {
        "id": "root",
        "component": "Approval",
        "title": "Deploy to production?",
        "description": "This replaces the running version.",
        "approveLabel": "Deploy",
        "declineLabel": "Not now",
        "status": "pending"
      }
    ]
  }
}
```

The block shows a placeholder until its required values arrive, locks the buttons after a click, and shows the result once the agent sends the new `status`.

## How it fits together

You own the blocks. Their source is copied into your app, so you and your coding agent can read and change it. Only the parts that have to follow A2UI and json-render are npm packages:

| Piece                 | Where it lives                               | Role                                                             |
| --------------------- | -------------------------------------------- | ---------------------------------------------------------------- |
| Blocks                | Your app, copied from [`registry`](registry) | What the agent sees and what the user sees                       |
| `@cuikit/core`        | npm                                          | Runtime: the block definition format and what every block shares |
| `@cuikit/a2ui`        | npm                                          | Adapter that exposes the blocks to A2UI                          |
| `@cuikit/json-render` | npm                                          | Adapter that exposes the blocks to json-render                   |
| `@cuikit/cli`         | npm, run with `npx`                          | Copies blocks into your app and installs the packages they need  |

## Add blocks

Run this in the folder of your app:

```sh
npx @cuikit/cli add approval
```

It does the following:

1. Finds your renderer in `package.json`: `@a2ui/react` or `@json-render/react`. If there is neither, it asks.
2. Installs `@cuikit/core` and the matching adapter with pnpm, npm, or bun, whichever your lockfile belongs to. Without such a lockfile it only writes them to `package.json`.
3. Copies the block files. The first time, it asks for the folder and saves it in `cuikit.json`. The default is `src/blocks` if your app has a `src` folder, and `blocks` otherwise.

Blocks import zod 4. If `package.json` does not have it, or has an older version, the CLI tells you.

| Name          | What you get                                                                  |
| ------------- | ----------------------------------------------------------------------------- |
| `approval`    | The approval block                                                            |
| `artifact`    | The artifact block. See [Artifact](#artifact)                                 |
| `connect`     | The connect block. See [Connect](#connect)                                    |
| `draft`       | The draft block. See [Draft](#draft)                                          |
| `theme`       | Optional CSS that sets every token, with dark colors. See [Styles](#styles)   |
| `a2ui-bridge` | Optional CSS that gives A2UI Basic parts the same look. See [Styles](#styles) |

You can add several at once, for example `add approval theme`.

| Option              | Effect                                                                                                    |
| ------------------- | --------------------------------------------------------------------------------------------------------- |
| `--yes`             | Does not ask and uses the defaults. Fails if the renderer is unknown and `--renderer` is not set          |
| `--json`            | Prints the result as one JSON object                                                                      |
| `--force`           | Overwrites files that you changed                                                                         |
| `--renderer <name>` | `a2ui` or `json-render`, instead of what `package.json` says                                              |
| `--css <variant>`   | `plain` or `layer`, which puts the block CSS in `@layer cui`. Default `plain`; `cuikit.json` remembers it |
| `--skip-install`    | Writes the packages to `package.json` but does not install them                                           |

To update a block, run `add` again with a newer version of the CLI. `cuikit.json` has a hash of each copied file, so the CLI can tell which files you changed. It keeps those, warns you, and updates the rest. `--yes` does not change that; only `--force` replaces them. The CLI does not change the version of a CUI package that `package.json` already has. If that version differs from its own, it warns you, and you raise it yourself. Commit `cuikit.json`.

A coding agent can run `npx @cuikit/cli add approval --yes --json` and read the result:

```json
{
  "packageManager": "pnpm",
  "copiedFiles": ["blocks/approval/approval.schema.ts"],
  "keptFiles": [],
  "addedPackages": [{ "name": "@cuikit/core", "version": "^0.1.0" }],
  "warnings": [],
  "errors": []
}
```

`keptFiles` are the files that were not overwritten because you changed them. When `errors` is not empty, the exit code is not 0.

## Blocks

The examples below assume that the approval is in `./blocks/approval`. The view file imports `./approval.schema.js`; if your bundler does not resolve `.js` to a `.ts` file, remove the extension.

A block is three files, and a larger one can have more, as the artifact does with its table of formats:

| File                 | Content                                                                                   |
| -------------------- | ----------------------------------------------------------------------------------------- |
| `approval.schema.ts` | What the agent sees: name, guide, props, events, and an example. It does not import React |
| `approval.tsx`       | The React component                                                                       |
| `approval.css`       | The styles. Import it once in your app: `import "./blocks/approval/approval.css"`         |

To make your own block, call `defineBlock` in a schema file and `implementBlock` in a view file, as the approval does, and pass the result to an adapter. `defineBlock` throws when a field of the guide is blank, `eventValues` names an event that is not in `events` or has a schema that cannot be written as JSON Schema, or the example does not match the props.

An event can carry a value, such as the text that the user edited. Give the event a zod 4 schema in `eventValues`, and pass the value to `emit` in the view file. An event without a schema sends only its name, as the events of the approval do:

```ts
export const replyDefinition = defineBlock({
  // name, guide, props, and the other fields
  events: ["send", "dismiss"],
  eventValues: {
    send: z.object({ text: z.string().describe("The text after the user's edits.") }),
  },
});

emit("send", { text });
emit("dismiss");
```

The agent sees the schema as JSON Schema in the description of the block. If a value does not match its schema, the block sends nothing and logs an error.

### Block states

An adapter tells a block how much of it has arrived, and the view file decides what each state looks like:

| State       | When                                                                                          | What the approval shows                |
| ----------- | --------------------------------------------------------------------------------------------- | -------------------------------------- |
| `streaming` | The agent is still sending, and a value in `requiredForRender` is missing or a value is wrong | A placeholder with `aria-busy`         |
| `ready`     | The props are complete and valid                                                              | The block                              |
| `invalid`   | The agent finished, and a value is missing or wrong, or the block threw                       | One line: "This block can't be shown." |

Both adapters take an `onError` option. It receives `{ block, id, issues }`, for example `{ block: "Approval", id: "root", issues: [{ path: "/status", message: "…" }] }`, once for the same error of the same block. Log it, or send it back to the agent so that the agent can correct the block.

### Answers

A click on a button sends its event and locks both buttons, so the user cannot answer twice. They stay locked until the agent sends the block again with another `status`. The approval then shrinks to one line with a mark, the result, and the title, for example `✓ Approved Deploy to production?`. The other results are `✕ Declined` and `– Expired`. The description is hidden. A screen reader announces the result without the mark.

The agent sets `tone` to `danger` for an action that deletes something or is hard to undo. It never picks a color.

### Connect

`Connect` asks for an app account that the agent needs, such as GitHub. It is one small card: an icon, `Connect GitHub`, the reason in one line, and a button. The permissions are folded below it.

The block does not sign anyone in. It sends `connect`, your app opens the sign-in, and the block follows the `status` that comes next:

| `status`     | What the user sees                                                                           |
| ------------ | -------------------------------------------------------------------------------------------- |
| `pending`    | The reason and `Connect`                                                                     |
| `connecting` | A locked button that spins                                                                   |
| `failed`     | `error` in place of the reason, or "Sign-in didn't finish" if there is none, and `Try again` |
| `connected`  | One line: `✓ Connected GitHub · acme`. Without an `account`, the line ends after the service |

A click locks the button until the `status` changes, so send `connecting` before a second `failed`.

The block has no brand logos. Pass the address of an icon as `iconUrl`; without it, or when it does not load, the block shows the first letter of the service.
The browser loads that address as soon as the block is drawn, so if the agent writes it, limit where images may come from, for example with `img-src` in your Content Security Policy.

In an A2UI app, `createCatalog` also returns a function named `connect`. Rename the block where you import both:

```ts
import { connect as connectBlock } from "./blocks/connect/connect";
```

### Draft

`Draft` shows an email or a chat message that the agent wrote. The user edits the recipient, the subject, and the body in the block itself, then presses `Send` or `Not now`. A `message` has a channel in place of the recipient and no subject.

The block does not send the text anywhere. Your app does that when it receives `send`, with the value of the event:

```json
{
  "to": "tomas@example.com",
  "subject": "Re: Launch notes",
  "body": "Hi Tomas, here they are.",
  "edited": true
}
```

`edited` tells the agent whether the user changed its draft. A `message` has no `subject` in the value. `dismiss` has no value.

While the text differs from the draft, the block shows `Edited · Undo`, and `Undo` brings the draft back. `Send` is disabled while the recipient or the body is blank. If the agent sends another `to`, `subject`, or `body`, the new draft replaces what the user edited.

After a click the block is locked, and it follows the `status` that comes next:

| `status`   | What the user sees                                                                                       |
| ---------- | -------------------------------------------------------------------------------------------------------- |
| `pending`  | The draft. A draft with new text can be answered again, even if the user already answered the one before |
| `answered` | One line: `✓ Sent Re: Launch notes`, with `· edited` if the user edited the text or `edited` is `true`   |
| `declined` | One line: `Not sent Re: Launch notes`                                                                    |
| `expired`  | One line: `– Expired` and the title, as in the approval                                                  |

The line names the recipient or the channel when there is no subject.

### Artifact

`Artifact` hands over what the agent made: files, web pages, and pull requests. Each item has a tile with its extension, a title, and one line with the name of the format and the `details` that the agent sent, such as `PDF · 4 pages · 1.2 MB`.

| `format`                             | Tile                                          | Name of the format                           |
| ------------------------------------ | --------------------------------------------- | -------------------------------------------- |
| `pdf`, `docx`, `xlsx`, `csv`, `pptx` | `PDF`, `DOCX`, `XLSX`, `CSV`, `PPTX`          | PDF, Word document, Spreadsheet, CSV, Slides |
| `md`                                 | `MD`                                          | Markdown                                     |
| `image`, `video`, `archive`, `file`  | `extension`, or `IMG`, `VIDEO`, `ZIP`, `FILE` | Image, Video, Archive, File                  |
| `page`, `pr`                         | `WEB`, `PR`                                   | Web page, Pull request                       |

An `image` with a `previewUrl` shows that picture in place of the tile. If the picture does not load, the tile comes back. The browser loads the address as soon as the block is drawn, as it does with the `iconUrl` of [Connect](#connect), so limit where images may come from.

The block does not open or download anything. Your app does that when it receives one of these events:

| Event         | When                                                                       | Value            |
| ------------- | -------------------------------------------------------------------------- | ---------------- |
| `open`        | The user presses an item                                                   | `{ "index": 0 }` |
| `download`    | The user presses the download button, which `page` and `pr` do not have    | `{ "index": 0 }` |
| `downloadAll` | The user presses `Download all`, which needs two or more items to download | None             |

`index` is the position in the `items` that the agent sent, starting at 0. The `url` of an item is for your app; the block does not show it. If the agent writes it, check it before you open it.

While the agent works on the items, it sends `status: "making"`. The block then shows `Making…` with the titles and has no buttons. When the agent sends a new version in another block, it sets `superseded` to `true` on the old one, which fades and says `Updated below`. The old version can still be opened.

### Styles

Edit `approval.css`, or leave it alone and style the block from your own CSS. Every selector is inside `:where()`, so it has no specificity and any rule of yours wins:

```css
[data-cui-slot="approval"][data-cui-tone="danger"] {
  border-color: crimson;
}
```

These names of the approval are stable:

| Attribute         | Values                                                                                                                                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `data-cui-slot`   | `approval` (the outer element), `approval-title`, `approval-description`, `approval-actions`, `approval-decline`, `approval-approve`, `approval-result`                                                      |
|                   | `approval-placeholder`, `approval-placeholder-title`, `approval-placeholder-description`, `approval-placeholder-actions`, `approval-placeholder-action` (one for each button) while the state is `streaming` |
|                   | `approval-result-mark` when the status is not `pending`                                                                                                                                                      |
|                   | `approval-invalid` while the state is `invalid`                                                                                                                                                              |
| `data-cui-state`  | On the outer element: `streaming`, `ready`, `invalid`                                                                                                                                                        |
| `data-cui-status` | On the outer element when it is `ready`: `pending`, `answered`, `declined`, `expired`                                                                                                                        |
| `data-cui-tone`   | On the outer element when it is `ready`: `default`, `danger`                                                                                                                                                 |

`approval-result` is empty while the status is `pending`. It has to be on the page before its text changes, or a screen reader does not announce the change.

And these of the connect block, which uses the same values of `data-cui-state`:

| Attribute         | Values                                                                                                                                                 |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `data-cui-slot`   | `connect` (the outer element), `connect-card` (the surface), `connect-title`, `connect-result`                                                         |
|                   | `connect-icon`, `connect-icon-image`, `connect-reason` (also holds the error), `connect-button`, `connect-spinner` until the status is `connected`     |
|                   | `connect-permissions`, `connect-permissions-summary`, `connect-permissions-mark`, `connect-permissions-list`, or `connect-note` when `scopes` is empty |
|                   | `connect-result-mark` when the status is `connected`                                                                                                   |
|                   | `connect-placeholder-icon`, `connect-placeholder-title`, `connect-placeholder-reason` while the state is `streaming`                                   |
|                   | `connect-invalid` while the state is `invalid`                                                                                                         |
| `data-cui-status` | On the outer element when it is `ready`: `pending`, `connecting`, `failed`, `connected`                                                                |
| `data-cui-open`   | On `connect-permissions`: `true`, `false`                                                                                                              |

And these of the draft, which uses the same values of `data-cui-state` and `data-cui-status` as the approval:

| Attribute       | Values                                                                                                                                                      |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `data-cui-slot` | `draft` (the outer element), `draft-title`, `draft-result`                                                                                                  |
|                 | `draft-header`, `draft-kind`, `draft-paper` (the white surface), `draft-actions`, `draft-dismiss`, `draft-send`, `draft-note` while the status is `pending` |
|                 | `draft-line` (the recipient or the subject), `draft-label`, `draft-field`, `draft-field-size` (hidden text that gives the field its height), `draft-input`  |
|                 | `draft-edited`, `draft-undo` while the text differs from the draft                                                                                          |
|                 | `draft-result-mark` when the status is `answered` or `expired`, `draft-result-edited`                                                                       |
|                 | `draft-placeholder-kind`, `draft-placeholder-title`, `draft-placeholder-line` while the state is `streaming`                                                |
|                 | `draft-invalid` while the state is `invalid`                                                                                                                |
| `data-cui-kind` | On the outer element when it is `ready`: `email`, `message`                                                                                                 |

`draft-input` and `draft-field-size` need the same font, padding, and line height, or a field gets the wrong height.

And these of the artifact, which uses the same values of `data-cui-state`:

| Attribute             | Values                                                                                                                                         |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `data-cui-slot`       | `artifact` (the outer element), `artifact-card` (the surface), `artifact-note` (`Updated below`, or empty)                                     |
|                       | `artifact-item`, `artifact-open` (the button that covers the item), `artifact-text`, `artifact-title`, `artifact-facts`, for each item         |
|                       | `artifact-tile`, `artifact-fold` (its corner), `artifact-glyph`, `artifact-extension`, or `artifact-thumbnail`                                 |
|                       | `artifact-download`, `artifact-download-icon`, or `artifact-open-mark` on a `page` or a `pr`                                                   |
|                       | `artifact-header`, `artifact-download-all`, `artifact-list`, `artifact-list-item` when there are several items                                 |
|                       | `artifact-making` in place of the items while the status is `making`                                                                           |
|                       | `artifact-placeholder`, `artifact-placeholder-tile`, `artifact-placeholder-title`, `artifact-placeholder-facts` while the state is `streaming` |
|                       | `artifact-invalid` while the state is `invalid`                                                                                                |
| `data-cui-status`     | On the outer element when it is `ready`: `making`, `ready`                                                                                     |
| `data-cui-superseded` | On the outer element when it is `ready`: `true`, `false`                                                                                       |
| `data-cui-format`     | On `artifact-tile`: the `format` of the item                                                                                                   |

To change the look of every block at once, set tokens. A block reads each one with a default, so you only set those that you want to change:

```css
:root {
  --cui-primary: #0b5fff;
  --cui-radius-control: 0.5rem;
}
```

| Tokens                                                                                                                                                                                                                                 | Use                                                                |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `--cui-background`, `--cui-foreground`, `--cui-muted`, `--cui-muted-foreground`, `--cui-primary`, `--cui-primary-foreground`, `--cui-destructive`, `--cui-destructive-foreground`, `--cui-border`, `--cui-ring`                        | Colors                                                             |
| `--cui-format-pdf`, `--cui-format-docx`, `--cui-format-xlsx`, `--cui-format-csv`, `--cui-format-pptx`, `--cui-format-md`, `--cui-format-image`, `--cui-format-video`, `--cui-format-archive`, `--cui-format-page`, `--cui-format-file` | Letters on the tile of an artifact. A `pr` uses `--cui-foreground` |
| `--cui-radius-surface`, `--cui-radius-control`                                                                                                                                                                                         | Corners of the block, and of its buttons and the one-line record   |
| `--cui-font-family`                                                                                                                                                                                                                    | Font                                                               |
| `--cui-space-1`, `--cui-space-2`, `--cui-space-3`, `--cui-space-4`, `--cui-space-5`                                                                                                                                                    | Spacing, from small to large                                       |

Blocks do not follow the color scheme of the system. For dark mode, set other token values, for example under `.dark`. That includes the `--cui-format-*` colors: their defaults are for a light tile, and the optional theme has lighter ones.

Two CSS files are optional. Get them with `npx @cuikit/cli add theme` and `npx @cuikit/cli add a2ui-bridge`, and import them once in your app:

- [`theme/theme.css`](registry/theme/theme.css) sets every token on `:root` and dark colors on `.dark` and `[data-theme="dark"]`. Use it when your app has no colors of its own to map.
- [`a2ui-bridge/a2ui-bridge.css`](registry/a2ui-bridge/a2ui-bridge.css) gives the A2UI Basic parts the colors, corners, and heading font of the `--cui-*` tokens. It also sets `color-scheme` to `dark` under `.dark` and `[data-theme="dark"]`, and to `light` otherwise. Put the class or attribute on the root element, because A2UI computes some of its colors there.

If your app orders its CSS with cascade layers, add blocks with `--css layer` to get their CSS inside `@layer cui`. The CLI leaves the two optional files out of the layer. Do not put the bridge in one yourself: the A2UI defaults are not in one, so they would win.

CUI does not need a headless UI library, shadcn, or Tailwind. The words used here are defined in [GLOSSARY.md](GLOSSARY.md).

## Use with A2UI

The adapter supports A2UI v1.0. It does not support v0.9.1 or earlier.

```tsx
import { A2uiSurface } from "@a2ui/react";
import { MessageProcessor } from "@a2ui/web_core";
import { createCatalog, setStreaming } from "@cuikit/a2ui";

import { approval } from "./blocks/approval/approval";

const { catalog, components, connect } = createCatalog([approval], {
  catalogId: "https://example.com/catalogs/chat/v1.json",
  onError: ({ block, id, issues }) => console.error(block, id, issues),
});
const processor = new MessageProcessor([catalog], ({ name, sourceComponentId }) =>
  console.log(name, sourceComponentId),
);
connect(processor);
processor.processMessagesWithErrors(messages);

const surface = processor.getSurface("chat");
surface && setStreaming(surface, false);
surface && <A2uiSurface surface={surface} />;
```

Send `catalog.toJson()` to the agent. It has the guide of each block, the description of each prop, and `instructions` with the rules for every block and one example message for each. The agent then sends messages such as these:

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

A button sends an A2UI action whose `name` is the event, such as `approve`, and whose `sourceComponentId` is the component id. The agent does not bind events. Inside a list template every item has the same component id, so the action also carries the item's place in the data model, for example `"context": { "dataPath": "/items/1" }`.

When an event carries a value, the action has it in `context.value`, next to `dataPath` if there is one, for example `"context": { "value": { "text": "See you at 3." }, "dataPath": "/items/1" }`. Read it from the `context` that the action listener of `MessageProcessor` receives: `({ name, context }) => console.log(name, context["value"])`. An event without a value has no `value` in `context`.

### Streaming and errors in A2UI

A block whose bound title has no value yet shows its placeholder. A2UI has no message for the end of a stream, so tell the surface yourself: call `setStreaming(surface, false)` when the agent's turn ends, and `setStreaming(surface, true)` before the agent sends more messages for the same surface. A surface counts as streaming until the first call, so without it a block that never gets its title keeps the placeholder.

A2UI rejects a whole `updateComponents` message when one block in it is wrong, including the valid blocks in that message. CUI does not change that. Two things limit the damage:

- Use `processMessagesWithErrors`. It handles each message on its own and returns the errors. `processMessages` throws at the first wrong message and drops the ones after it.
- Call `connect(processor)` before the first message. It passes the rejected block to `onError` at once. In the place of the block it shows the placeholder while the surface streams, then the `invalid` line, when the block is the root or a component on the surface already refers to it. A valid block with the same id replaces it. A block that was already on the surface stays as it was.

Errors that a block finds itself, such as a title that never arrived, also go to `surface.onError`, where A2UI reports rejected messages. Their code is `VALIDATION_FAILED`, or `RENDER_FAILED` when the component threw. The `errorHandler` option of `MessageProcessor` receives only rejected messages. A block that throws does not affect the rest of the surface.

To use the blocks together with the A2UI Basic catalog, derive one catalog from both:

```ts
import { basicCatalog } from "@a2ui/web_core/catalogs/basic/v1";

const appCatalog = basicCatalog.derive({
  catalogId: "https://example.com/catalogs/app/v1.json",
  components: [...basicCatalog.components.keys(), ...components],
  instructions: catalog.instructions ?? "",
});
const appDocument = appCatalog.toJson();
```

A derived catalog does not take over any instructions, so pass those of the CUI catalog and add your own to them.

Call `toJson()` on a derived catalog before its first render. `@a2ui/react` 0.17 replaces the components when it renders them, and a document created after that lacks their descriptions. `createCatalog` does this for its own catalog.

### zod 3 and zod 4

CUI defines props with zod 4, and A2UI uses its own copy of zod 3. The adapter passes JSON Schema between them, so the two versions never mix at run time. `@a2ui/react` lists `zod@^3.25.76` both as a dependency and as a peer dependency. In a project that has zod 4, pnpm reports an unmet peer and links `@a2ui/react` to zod 4, and then its types do not match those of `@a2ui/web_core`. Remove the peer in `pnpm-workspace.yaml`, as this repository does, so that `@a2ui/react` uses its own zod 3:

```yaml
overrides:
  "@a2ui/react>zod:peer": "-"
```

## Use with json-render

```tsx
import { createCatalog, createRegistry } from "@cuikit/json-render";
import { JSONUIProvider, Renderer } from "@json-render/react";

import { approval } from "./blocks/approval/approval";

const catalog = createCatalog([approval]);
const { registry, handlers } = createRegistry([approval], {
  onEvent: ({ event, componentId }) => console.log(event, componentId),
  onError: ({ block, id, issues }) => console.error(block, id, issues),
});

<JSONUIProvider registry={registry} handlers={handlers}>
  <Renderer spec={spec} registry={registry} loading={isStreaming} />
</JSONUIProvider>;
```

Pass `loading` while the spec streams, for example `isStreaming` from `useUIStream`. Without it, every spec counts as complete, so a block that is still arriving shows the `invalid` line and calls `onError`.

If you compile the stream yourself, start with an empty spec. Without `elements`, `Renderer` throws a `TypeError` as soon as `root` arrives:

```ts
import { createSpecStreamCompiler, type Spec } from "@json-render/core";

const compiler = createSpecStreamCompiler<Spec>({ root: "", elements: {} });
```

To write the prompt on a server, use the schema files and the `catalog` entry point. Neither loads React:

```ts
import { createCatalog, customRules } from "@cuikit/json-render/catalog";

import { approvalDefinition } from "./blocks/approval/approval.schema";

const prompt = createCatalog([approvalDefinition]).prompt({ customRules });
```

`customRules` holds the rules for every CUI block. To add your own, pass `[...customRules, "Your rule."]`. The prompt describes each block with its guide, its props, and its example.

json-render does not tell a component its own key, so the spec binds each event to the `cuiEvent` action and passes the event name and the component id as params. `catalog.prompt()` tells the agent to do this. If an event has no binding, or its binding names another event, the component sends nothing and logs an error. The `id` in `onError` is the same component id; it is `undefined` when the spec binds no event of the block or the id cannot be resolved. Inside `repeat`, every item has the same key, so give each one its own id, for example `{ "$template": "approval-${id}" }`.

When an event carries a value, `onEvent` receives it as `value`, for example `{ event: "send", componentId: "reply", value: { text: "See you at 3." } }`. The block adds it to the params of `cuiEvent`, so the spec binds the event as usual and does not write `value`. One that it writes is dropped, so `value` always comes from the user and matches the schema. Only the `handlers` from `createRegistry` can read the value, so do not replace the `cuiEvent` handler with your own. An event without a value has no `value`.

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

To add the blocks to an app that has its own catalog, merge the records:

```ts
const merged = defineCatalog(schema, {
  components: { ...appCatalog.data.components, ...catalog.data.components },
  actions: { ...appCatalog.data.actions, ...catalog.data.actions },
});
const mergedRegistry = { ...appRegistry, ...registry };
const mergedHandlers = { ...appHandlers, ...handlers };
```

Put at least two components of your app before the CUI blocks, and one that accepts children first. `merged.prompt()` builds its layout examples from the first two components, with the first one as the container. CUI blocks take no children, and those examples leave out their event bindings. Pass `customRules` to it as well.

In json-render 0.24, `catalog.validate()` rejects bindings such as `{ "$state": "/title" }` when the catalog has only one component. Rendering is not affected, and a catalog with two or more components accepts them.

## Status

Pre-release. The packages, including the CLI, are not published to npm, so the `npx` commands above do not work yet. Until then, copy a folder such as [`registry/approval`](registry/approval) yourself. The blocks so far are `Approval`, `Artifact`, `Connect`, and `Draft`. All of them work in A2UI and json-render.

To read the documentation and try the blocks in both renderers, run the site: `pnpm --filter @cuikit/site dev`.

To work on CUI, see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
