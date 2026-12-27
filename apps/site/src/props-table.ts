import { type BlockDefinition, toPropsJsonSchema } from "@cuikit/core";

type PropSchema = Exclude<
  NonNullable<ReturnType<typeof toPropsJsonSchema>["properties"]>[string],
  boolean
>;

export interface PropRow {
  name: string;
  required: boolean;
  type: string;
  defaultValue: string | undefined;
  description: string;
}

const formatType = ({ enum: values, type }: PropSchema) =>
  values === undefined
    ? [type ?? "unknown"].flat().join(" | ")
    : values.map((value) => JSON.stringify(value)).join(" | ");

export function toPropRows(definition: BlockDefinition): PropRow[] {
  const { properties = {}, required = [] } = toPropsJsonSchema(definition);
  return Object.entries(properties).flatMap(([name, schema]) =>
    typeof schema === "boolean"
      ? []
      : [
          {
            name,
            required: required.includes(name),
            type: formatType(schema),
            defaultValue: schema.default === undefined ? undefined : JSON.stringify(schema.default),
            description: schema.description ?? "",
          },
        ],
  );
}
