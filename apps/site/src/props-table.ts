import { type BlockDefinition, toPropsJsonSchema } from "@cuikit/core";

type PropSchema = Exclude<
  NonNullable<ReturnType<typeof toPropsJsonSchema>["properties"]>[string],
  boolean
>;

type ObjectSchema = Pick<PropSchema, "properties" | "required">;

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

function toRows({ properties = {}, required = [] }: ObjectSchema, prefix = ""): PropRow[] {
  return Object.entries(properties).flatMap(([name, schema]) => {
    if (typeof schema === "boolean") {
      return [];
    }
    const { items } = schema;
    const row = {
      name: `${prefix}${name}`,
      required: required.includes(name),
      type: formatType(schema),
      defaultValue: schema.default === undefined ? undefined : JSON.stringify(schema.default),
      description: schema.description ?? "",
    };
    return typeof items === "object" && !Array.isArray(items)
      ? [row, ...toRows(items, `${row.name}[].`)]
      : [row];
  });
}

export const toPropRows = (definition: BlockDefinition) => toRows(toPropsJsonSchema(definition));
