import Anthropic from "@anthropic-ai/sdk";

import type { AskModel } from "./run-cases.js";

const MAX_OUTPUT_TOKENS = 16_000;

export function createClaude(apiKey: string, model: string): AskModel {
  const client = new Anthropic({ apiKey });

  return async ({ system, messages }) => {
    const { content, stop_reason } = await client.messages.create({
      model,
      max_tokens: MAX_OUTPUT_TOKENS,
      system,
      messages: [...messages],
    });
    if (stop_reason !== "end_turn") {
      throw new Error(`The model stopped before it finished: ${stop_reason}`);
    }
    return content.flatMap((block) => (block.type === "text" ? block.text : [])).join("");
  };
}
