import { type BlockDefinition, toBlockDescription, toPropsJsonSchema } from "@cuikit/core";

type PropsJsonSchema = ReturnType<typeof toPropsJsonSchema>;
type PropJsonSchema = NonNullable<PropsJsonSchema["properties"]>[string];

const SCALAR_DYNAMIC_TYPES: Readonly<Partial<Record<string, string>>> = {
  string: "DynamicString",
  number: "DynamicNumber",
  integer: "DynamicNumber",
  boolean: "DynamicBoolean",
};

function findDynamicType(schema: PropJsonSchema): string | undefined {
  if (typeof schema === "boolean") {
    return undefined;
  }
  if (schema.type === "array") {
    const { items } = schema;
    return typeof items === "object" && !Array.isArray(items) && items.type === "string"
      ? "DynamicStringList"
      : undefined;
  }
  return typeof schema.type === "string" ? SCALAR_DYNAMIC_TYPES[schema.type] : undefined;
}

function toBindable(componentName: string, propName: string, schema: PropJsonSchema) {
  const dynamicType = findDynamicType(schema);
  if (typeof schema === "boolean" || dynamicType === undefined) {
    throw new Error(
      `${componentName}.${propName} cannot be bindable: A2UI has dynamic types only for strings, numbers, booleans, and lists of strings.`,
    );
  }
  return {
    $ref: `common_types.json#/$defs/${dynamicType}`,
    ...(schema.description === undefined ? {} : { description: schema.description }),
    ...(schema.default === undefined ? {} : { default: schema.default }),
  };
}

export function toComponentSchema(definition: BlockDefinition) {
  const { name, bindableProps } = definition;
  const { properties = {}, required = [], $defs } = toPropsJsonSchema(definition);
  if ($defs !== undefined) {
    throw new Error(
      `${name} cannot use recursive props or props with a schema id: the A2UI catalog has no place for their shared definitions (${Object.keys($defs).join(", ")}).`,
    );
  }
  return {
    type: "object",
    description: toBlockDescription(definition),
    properties: {
      component: { const: name },
      ...Object.fromEntries(
        Object.entries(properties).map(([propName, schema]) => [
          propName,
          bindableProps.includes(propName) ? toBindable(name, propName, schema) : schema,
        ]),
      ),
    },
    required: ["component", ...required],
  };
}
