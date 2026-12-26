import type { Block } from "@cuikit/core";

import { createA2uiFormat } from "./a2ui-format.js";
import type { AgentFormat } from "./agent-output.js";
import type { Message, NamedCase, RendererName } from "./eval-case.js";
import { createJsonRenderFormat } from "./json-render-format.js";
import { findFailures } from "./score.js";

export interface ModelRequest {
  system: string;
  messages: readonly Message[];
}

export type AskModel = (request: ModelRequest) => Promise<string>;

export type CaseResult = { name: string; renderer: RendererName } & (
  | { status: "passed" }
  | { status: "failed"; failures: readonly string[]; answer: string }
  | { status: "error"; reason: string }
);

const HOST_PROMPT =
  "You are the assistant in a chat app. You can act for the user in the app: manage files, deploy services, send email, and handle payments. The app shows the user your text and your UI.";

async function runCase(
  { name, conversation, ...expected }: NamedCase,
  renderer: RendererName,
  { systemPrompt, readOutput }: AgentFormat,
  askModel: AskModel,
): Promise<CaseResult> {
  try {
    const answer = await askModel({ system: systemPrompt, messages: conversation });
    const failures = findFailures(expected, readOutput(answer));
    return failures.length === 0
      ? { name, renderer, status: "passed" }
      : { name, renderer, status: "failed", failures, answer };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { name, renderer, status: "error", reason };
  }
}

export async function* runCases(
  cases: readonly NamedCase[],
  blocks: readonly Block[],
  askModel: AskModel,
): AsyncGenerator<CaseResult> {
  const formats: Record<RendererName, AgentFormat> = {
    a2ui: createA2uiFormat(blocks, HOST_PROMPT),
    "json-render": createJsonRenderFormat(blocks, HOST_PROMPT),
  };
  for (const evalCase of cases) {
    yield* await Promise.all(
      evalCase.renderers.map((renderer) =>
        runCase(evalCase, renderer, formats[renderer], askModel),
      ),
    );
  }
}
