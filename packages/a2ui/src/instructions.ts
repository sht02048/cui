import { agentRules, type BlockDefinition } from "@cuikit/core";

function toExample({ name, example }: BlockDefinition): string {
  const message = {
    version: "1.0",
    updateComponents: {
      surfaceId: "chat",
      components: [{ id: "root", component: name, ...example }],
    },
  };
  return `### ${name}\n\n\`\`\`json\n${JSON.stringify([message], null, 2)}\n\`\`\``;
}

export function toInstructions(definitions: readonly BlockDefinition[]): string {
  return [
    "## Rules",
    agentRules.map((rule) => `- ${rule}`).join("\n"),
    "## Examples",
    "Each example updates a surface that `createSurface` has already opened.",
    ...definitions.map(toExample),
  ].join("\n\n");
}
