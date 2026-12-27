import type { BlockState } from "@cuikit/core";
import { artifactDefinition } from "@cuikit/registry/artifact.schema";
import type { z } from "zod";

import { toComponentUpdate } from "../stage/a2ui-messages.ts";
import type { NextTurn } from "../stage/block-stage.tsx";
import { toBlockSpec } from "../stage/json-render-spec.ts";
import type { BlockMessage } from "../stage/preview.ts";

type ArtifactProps = z.input<typeof artifactDefinition.props>;
type Item = ArtifactProps["items"][number];
type Format = Item["format"];

export const FORMATS = artifactDefinition.props.shape.items.element.shape.format.options;
export const EXAMPLES = ["one", "many", "new version", "making"] as const;

type Example = (typeof EXAMPLES)[number];

export interface ArtifactOptions {
  format: Format;
  example: Example;
  state: BlockState;
}

interface Conversation {
  agentMessage: string;
  message: BlockMessage;
  nextTurn?: NextTurn;
}

export const USER_MESSAGE = "Send me the launch wrap-up when it's done.";

const ITEMS: Record<Format, Item> = {
  pdf: { title: "Launch notes.pdf", format: "pdf", details: ["4 pages", "1.2 MB"] },
  docx: { title: "Launch notes.docx", format: "docx", details: ["3 pages", "48 KB"] },
  xlsx: { title: "Q4 pipeline.xlsx", format: "xlsx", details: ["3 sheets", "214 rows"] },
  csv: { title: "leads-december.csv", format: "csv", details: ["1,240 rows", "86 KB"] },
  pptx: { title: "Launch review.pptx", format: "pptx", details: ["12 slides", "3.4 MB"] },
  md: { title: "CHANGELOG.md", format: "md", details: ["2 KB"] },
  image: {
    title: "launch-hero.svg",
    format: "image",
    extension: "svg",
    details: ["SVG", "1600 × 900"],
    previewUrl: "/launch-hero.svg",
  },
  video: {
    title: "walkthrough.mp4",
    format: "video",
    extension: "mp4",
    details: ["0:48", "12 MB"],
  },
  archive: {
    title: "assets.zip",
    format: "archive",
    extension: "zip",
    details: ["24 files", "18 MB"],
  },
  page: {
    title: "Launch page",
    format: "page",
    details: ["example.com/launch"],
    url: "https://example.com/launch",
  },
  pr: {
    title: "Fix the date on the invoice",
    format: "pr",
    details: ["acme/web #482", "+34 −8"],
    url: "https://example.com/acme/web/pull/482",
  },
  file: { title: "launch.key", format: "file", extension: "key", details: ["5.1 MB"] },
};

function toMessage(props: Partial<ArtifactProps>): BlockMessage {
  const { name, events } = artifactDefinition;
  return {
    a2uiUpdates: [toComponentUpdate(name, props)],
    jsonRenderSpec: toBlockSpec({ key: "artifact", type: name, props, events }),
  };
}

const addDetail = (item: Item, detail: string): Item => ({
  ...item,
  details: [...(item.details ?? []), detail],
});

function toReadyConversation(item: Item, example: Example): Conversation {
  switch (example) {
    case "one":
      return { agentMessage: "Here it is.", message: toMessage({ items: [item] }) };
    case "many":
      return {
        agentMessage: "I made three files.",
        message: toMessage({ items: [ITEMS.pdf, ITEMS.xlsx, ITEMS.image] }),
      };
    case "new version":
      return {
        agentMessage: "Here it is.",
        message: toMessage({ items: [addDetail(item, "version 1")], superseded: true }),
        nextTurn: {
          userMessage: "Change the date to January 14.",
          agentMessage: "Done.",
          message: toMessage({ items: [addDetail(item, "version 2")] }),
        },
      };
    case "making":
      return {
        agentMessage: "I'm working on it.",
        message: toMessage({ items: [item], status: "making" }),
      };
  }
}

export function toConversation({ format, example, state }: ArtifactOptions): Conversation {
  return state === "ready"
    ? toReadyConversation(ITEMS[format], example)
    : { agentMessage: "Here it is.", message: toMessage({}) };
}
