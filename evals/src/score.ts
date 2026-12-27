import type { AgentOutput, OutputBlock } from "./agent-output.js";
import type { Expectation } from "./eval-case.js";

type RequiredBlock = Expectation["requiredBlocks"][number];

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function hasValue(actual: unknown, expected: unknown): boolean {
  if (Array.isArray(expected)) {
    return (
      Array.isArray(actual) && expected.every((value, index) => hasValue(actual[index], value))
    );
  }
  if (isObject(expected)) {
    return (
      isObject(actual) &&
      Object.entries(expected).every(([name, value]) => hasValue(actual[name], value))
    );
  }
  return actual === expected;
}

function findMissingBlock({ name, props }: RequiredBlock, blocks: readonly OutputBlock[]) {
  const candidates = blocks.filter((block) => block.name === name);
  if (candidates.length === 0) {
    return [`Required block ${name} is missing.`];
  }
  const matches = candidates.some((block) => hasValue(block.props, props));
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
      ? [`Expected text only, but the answer has UI (${[...names].join(", ")}).`]
      : []),
    ...expected.requiredBlocks.flatMap((required) => findMissingBlock(required, blocks)),
    ...expected.forbiddenBlocks
      .filter((name) => names.has(name))
      .map((name) => `Forbidden block ${name} is in the answer.`),
  ];
}
