import { agentRules, type BlockDefinition, toEventValueJsonSchemas } from "@cuikit/core";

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

function toEventValues(definitions: readonly BlockDefinition[]): string[] {
  const lines = definitions.flatMap((definition) =>
    Object.entries(toEventValueJsonSchemas(definition)).map(
      ([event, schema]) => `- ${definition.name} \`${event}\`: ${JSON.stringify(schema)}`,
    ),
  );
  return lines.length === 0
    ? []
    : [
        "## Event values",
        "The action of each event below carries in `context.value` what the user entered or picked. The value matches the JSON Schema:",
        lines.join("\n"),
      ];
}

export function toInstructions(definitions: readonly BlockDefinition[]): string {
  return [
    "## Rules",
    agentRules.map((rule) => `- ${rule}`).join("\n"),
    ...toEventValues(definitions),
    "## Examples",
    "Each example updates a surface that `createSurface` has already opened.",
    ...definitions.map(toExample),
  ].join("\n\n");
}
