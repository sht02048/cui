import { type BlockDefinition, toBlockDescription } from "@cuikit/core";
import { z } from "zod";

function findDescription(schema: unknown): string | undefined {
  if (!(schema instanceof z.ZodType)) {
    return undefined;
  }
  if (schema.description !== undefined) {
    return schema.description;
  }
  return schema instanceof z.ZodOptional ||
    schema instanceof z.ZodNullable ||
    schema instanceof z.ZodDefault
    ? findDescription(schema.unwrap())
    : undefined;
}

function describeProps({ props }: BlockDefinition): string[] {
  const descriptions = Object.entries(props.shape).flatMap(([name, schema]) => {
    const description = findDescription(schema);
    return description === undefined ? [] : [`\`${name}\`: ${description}`];
  });
  return descriptions.length === 0 ? [] : [`Props: ${descriptions.join(" ")}`];
}

export function toComponentDescription(definition: BlockDefinition): string {
  return [
    toBlockDescription(definition),
    ...describeProps(definition),
    `Example props: ${JSON.stringify(definition.example)}`,
  ].join(" ");
}
