import type { ShikiConfig } from "astro";

import { labelCode } from "./label.ts";

const BOLD = 2;
const STRONG = { foreground: "var(--ink)", fontStyle: "bold" };
const KEY_TOKEN = { color: "var(--ink)", fontStyle: BOLD };

export const shikiConfig = {
  theme: {
    name: "cui",
    type: "light",
    fg: "var(--ink)",
    bg: "#ffffff",
    settings: [
      { settings: { foreground: "var(--ink)", background: "#ffffff" } },
      {
        scope: ["punctuation", "meta.brace", "keyword.operator", "storage.type.function.arrow"],
        settings: { foreground: "var(--punctuation)", fontStyle: "" },
      },
      {
        scope: ["string", "punctuation.definition.string"],
        settings: { foreground: "var(--accent-ink)" },
      },
      {
        scope: [
          "string.unquoted.argument.shell",
          "punctuation.definition.entity.css",
          "punctuation.definition.constant.css",
        ],
        settings: { foreground: "var(--ink)" },
      },
      {
        scope: [
          "comment",
          "punctuation.definition.comment",
          "constant.other.option",
          "string.unquoted.argument.shell constant.other.option",
        ],
        settings: { foreground: "var(--subtle)" },
      },
      {
        scope: [
          "keyword.control",
          "keyword.operator.new",
          "keyword.operator.expression",
          "storage",
          "entity.name.function.call.shell",
          "entity.name.command.shell",
          "support.function.builtin.shell",
          "entity.name.tag.yaml",
          "support.type.property-name",
          "meta.object-literal.key",
          "meta.property-list.css variable.css",
        ],
        settings: STRONG,
      },
    ],
  },
  transformers: [
    {
      name: "cui:quoted-yaml-key",
      tokens(lines) {
        if (this.options.lang !== "yaml") {
          return;
        }
        for (const line of lines) {
          const key = line[line.findIndex(({ content }) => content.startsWith(":")) - 1];
          if (key) {
            Object.assign(key, KEY_TOKEN);
          }
        }
      },
    },
    {
      name: "cui:semibold",
      span(node) {
        const style = String(node.properties["style"]);
        node.properties["style"] = style.replace("font-weight:bold", "font-weight:600");
      },
    },
    {
      name: "cui:label",
      pre(node) {
        node.properties["data-label"] = labelCode(this.options.lang, this.options.meta?.__raw);
      },
    },
  ],
} satisfies Partial<ShikiConfig>;
