import { A2uiError, A2uiRequestProcessor, DirectJsonFormatFactory } from "@a2ui/agent";
import { createCatalog } from "@cuikit/a2ui";
import type { Block } from "@cuikit/core";
import { z } from "zod";

import type { AgentFormat, AgentOutput } from "./agent-output.js";

const CATALOG_ID = "https://example.com/catalogs/chat/v1.json";

const componentsSchema = z
  .array(z.looseObject({ id: z.string(), component: z.string() }))
  .default([]);

const messageSchema = z.object({
  createSurface: z.object({ components: componentsSchema }).optional(),
  updateComponents: z.object({ components: componentsSchema }).optional(),
});

function readBlocks(message: unknown) {
  const { createSurface, updateComponents } = messageSchema.parse(message);
  return [...(createSurface?.components ?? []), ...(updateComponents?.components ?? [])].map(
    ({ id: _id, component, ...props }) => ({ name: component, props }),
  );
}

export function createA2uiFormat(blocks: readonly Block[], hostPrompt: string): AgentFormat {
  const { catalog } = createCatalog(blocks, { catalogId: CATALOG_ID });
  const processor = new A2uiRequestProcessor([catalog], undefined, new DirectJsonFormatFactory());

  const readOutput = (text: string): AgentOutput => {
    try {
      const messages = processor
        .parseResponse(text)
        .flatMap((part) => (part.type === "a2ui" ? part.a2ui : []));
      if (messages.length === 0) {
        return { kind: "text" };
      }
      const shown = messages.flatMap(readBlocks);
      return shown.length === 0
        ? { kind: "unreadable", reason: "The A2UI messages have no component." }
        : { kind: "ui", blocks: shown };
    } catch (error) {
      if (error instanceof A2uiError) {
        return { kind: "unreadable", reason: error.message };
      }
      throw error;
    }
  };

  return { systemPrompt: `${hostPrompt}\n\n${processor.promptSnippet}`, readOutput };
}
