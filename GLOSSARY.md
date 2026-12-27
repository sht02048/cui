# Glossary

Use these words in code, docs, tickets, and pull requests.

| Term             | Meaning                                                                                                                                            |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Block**        | The chat UI for one moment in a conversation, such as an approval, that an agent sends by name. It has a schema file, a view file, and a CSS file. |
| **Part**         | A basic component that A2UI Basic or json-render provides, such as a button or a column. Parts are not made by CUI.                                |
| **Block source** | The original files of a block in this repository, under `registry/`. Apps get a copy; tests, the playground, and the site import the original.     |
| **Runtime**      | `@cuikit/core`: the block definition format and what every block shares. It contains no blocks.                                                    |
| **Adapter**      | `@cuikit/a2ui` or `@cuikit/json-render`. It turns a list of blocks into what one renderer needs and sends the user's answers to the host.          |
| **Host**         | The app that uses the blocks. It owns its copy of the block files.                                                                                 |

"Component" on its own means a React component, or a component in the sense of A2UI or json-render. It is not another word for block.
