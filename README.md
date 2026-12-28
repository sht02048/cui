<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/lockup-dark.svg">
    <img src="brand/lockup.svg" alt="cui" height="56">
  </picture>
</p>

<p align="center"><a href="https://cui-lilac.vercel.app">Docs</a> · <a href="https://cui-lilac.vercel.app/blocks/approval/">Blocks</a> · <a href="https://cui-lilac.vercel.app/install/">Install</a> · <a href="CONTRIBUTING.md">Contributing</a></p>

# CUI

CUI is a library of chat UI blocks that AI agents send: one block per moment in a conversation, rendered the same in A2UI and json-render.

<p align="center">
  <img src=".github/assets/approval-chat.png" alt="An Approval block inside an agent chat" width="480">
</p>

> **Pre-release.** The packages are not on npm yet, so `npx @cuikit/cli` does not work. Until the first release, copy a block folder from [`registry`](registry) into your app. See [Quick start](#quick-start).

## When to use it

Use CUI when you are adding [A2UI](https://a2ui.org) or [json-render](https://json-render.dev) to a chat app, and the agent has to get an answer from the user or show a result.

For ordinary app screens, such as a dashboard or settings, use the [A2UI Basic catalog](https://a2ui.org/concepts/catalogs/) or the [shadcn components of json-render](https://json-render.dev/docs/api/shadcn) instead.

## Blocks

| Block                                                       | What it does                                                                                         |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| [`Approval`](https://cui-lilac.vercel.app/blocks/approval/) | Asks the user to approve or decline one action before the agent takes it.                            |
| [`Connect`](https://cui-lilac.vercel.app/blocks/connect/)   | Asks the user to connect one of their app accounts, such as GitHub or Slack.                         |
| [`Draft`](https://cui-lilac.vercel.app/blocks/draft/)       | Shows an email or a chat message that the agent wrote, and lets the user edit it before it goes out. |
| [`Artifact`](https://cui-lilac.vercel.app/blocks/artifact/) | Hands over what the agent made: documents, images, web pages, or pull requests.                      |

Every block works in A2UI and json-render, and shows a placeholder while it streams. `Approval`, `Connect`, and `Draft` lock after the user answers, and shrink to one line once the agent sends the result.

## One block instead of nine parts

An agent wants to ask before it deploys. With A2UI Basic, it assembles a card, a column, two texts, a row, and two buttons with their labels, every time. With CUI, it sends one `Approval`:

```json
{
  "id": "root",
  "component": "Approval",
  "title": "Deploy to production?",
  "description": "This replaces the running version.",
  "approveLabel": "Deploy",
  "declineLabel": "Not now",
  "status": "pending"
}
```

<details>
<summary>The same approval with A2UI Basic parts</summary>

```json
[
  { "id": "root", "component": "Card", "child": "content" },
  { "id": "content", "component": "Column", "children": ["title", "description", "actions"] },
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
```

The buttons are still there after the user answers.

</details>

What you get:

- **Users** see the same shape every time, and the chat history stays short.
- **Agents** name one block instead of assembling parts, which takes fewer tokens and leaves less room for mistakes.
- **Host developers** own the block source and theme it with `--cui-*` tokens. Tailwind and shadcn are not needed.

## Quick start

1. Copy a block into your app. Until the first release, copy the folder, such as [`registry/approval`](registry/approval), and [build the packages it needs from a clone](https://cui-lilac.vercel.app/install/#before-the-first-release). After it:

   ```sh
   npx @cuikit/cli add approval
   ```

2. Import its styles once:

   ```ts
   import "./blocks/approval/approval.css";
   ```

3. Connect it to your renderer and tell the agent about it:

   - [A2UI](https://cui-lilac.vercel.app/adapters/a2ui/): `createCatalog` from `@cuikit/a2ui`, then send `catalog.toJson()` to the agent.
   - [json-render](https://cui-lilac.vercel.app/adapters/json-render/): `createRegistry` from `@cuikit/json-render`, and `createCatalog(...).prompt({ customRules })` for the agent.

## How it fits together

You own the blocks: their source is copied into your app, so you and your coding agent can read and change it. Only the parts that have to follow A2UI and json-render are npm packages.

| Piece                 | Where it lives                               | Role                                                  |
| --------------------- | -------------------------------------------- | ----------------------------------------------------- |
| Blocks                | Your app, copied from [`registry`](registry) | What the agent sees and what the user sees            |
| `@cuikit/core`        | npm                                          | Runtime: the block format and what every block shares |
| `@cuikit/a2ui`        | npm                                          | Adapter for A2UI v1.0                                 |
| `@cuikit/json-render` | npm                                          | Adapter for json-render                               |
| `@cuikit/cli`         | npm, run with `npx`                          | Copies blocks into your app                           |

## Documentation

- [Install](https://cui-lilac.vercel.app/install/): CLI options and updating a block
- [Theming](https://cui-lilac.vercel.app/theming/): tokens, dark mode, and the optional theme
- [A2UI](https://cui-lilac.vercel.app/adapters/a2ui/) and [json-render](https://cui-lilac.vercel.app/adapters/json-render/): streaming, events, and errors
- Block pages: props, events, states, and a live example in both renderers

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). The words block, part, runtime, adapter, and host are defined in [GLOSSARY.md](GLOSSARY.md).

## License

[MIT](LICENSE)
