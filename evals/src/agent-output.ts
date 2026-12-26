export interface OutputBlock {
  name: string;
  props: Readonly<Record<string, unknown>>;
}

export type AgentOutput =
  | { kind: "text" }
  | { kind: "ui"; blocks: readonly OutputBlock[] }
  | { kind: "unreadable"; reason: string };

export interface AgentFormat {
  systemPrompt: string;
  readOutput(this: void, text: string): AgentOutput;
}
