import { type BlockDefinition, toBlockDescription, toPropsJsonSchema } from "@cuikit/core";

function describeProps(definition: BlockDefinition): string[] {
  const { properties = {} } = toPropsJsonSchema(definition);
  const descriptions = Object.entries(properties).flatMap(([name, schema]) =>
    typeof schema === "boolean" || schema.description === undefined
      ? []
      : [`\`${name}\`: ${schema.description}`],
  );
  return descriptions.length === 0 ? [] : [`Props: ${descriptions.join(" ")}`];
}

export function toComponentDescription(definition: BlockDefinition): string {
  return [
    toBlockDescription(definition),
    ...describeProps(definition),
    `Example props: ${JSON.stringify(definition.example)}`,
  ].join(" ");
}
