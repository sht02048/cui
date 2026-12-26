import { isDeepStrictEqual } from "node:util";

import type { AgentOutput, OutputBlock } from "./agent-output.js";
import type { Expectation } from "./eval-case.js";

type RequiredBlock = Expectation["requiredBlocks"][number];

function findMissingBlock({ name, props }: RequiredBlock, blocks: readonly OutputBlock[]) {
  const candidates = blocks.filter((block) => block.name === name);
  if (candidates.length === 0) {
    return [`Required block ${name} is missing.`];
  }
  const matches = candidates.some((block) =>
    Object.entries(props).every(([prop, value]) => isDeepStrictEqual(block.props[prop], value)),
  );
  return matches
    ? []
    : [
        `Required block ${name} does not have the props ${JSON.stringify(props)}: got ${JSON.stringify(candidates.map((block) => block.props))}.`,
      ];
}

export function findFailures(expected: Expectation, output: AgentOutput): string[] {
  if (output.kind === "unreadable") {
    return [`The UI in the answer cannot be shown: ${output.reason}`];
  }
  const blocks = output.kind === "ui" ? output.blocks : [];
  const names = new Set(blocks.map(({ name }) => name));
  return [
    ...(expected.noUi && output.kind === "ui"
      ? [`Expected text only, but the answer has UI (${[...names].join(", ") || "no blocks"}).`]
      : []),
    ...expected.requiredBlocks.flatMap((required) => findMissingBlock(required, blocks)),
    ...expected.forbiddenBlocks
      .filter((name) => names.has(name))
      .map((name) => `Forbidden block ${name} is in the answer.`),
  ];
}
