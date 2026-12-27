import type { BlockDefinition } from "@cuikit/core";

const schemaFiles = import.meta.glob<Record<string, BlockDefinition>>(
  "../../../registry/*/*.schema.ts",
  { eager: true },
);

const blockPages = Object.entries(schemaFiles).flatMap(([path, definitions]) =>
  Object.values(definitions).map(({ name }) => ({
    label: name,
    href: `/blocks/${path.split("/").at(-2)}/`,
  })),
);

export const navigation = [
  {
    title: "Introduction",
    pages: [
      { label: "What is CUI", href: "/what-is-cui/" },
      { label: "Install", href: "/install/" },
      { label: "Theming", href: "/theming/" },
    ],
  },
  { title: "Blocks", pages: blockPages },
  {
    title: "Adapters",
    pages: [
      { label: "A2UI", href: "/adapters/a2ui/" },
      { label: "json-render", href: "/adapters/json-render/" },
    ],
  },
];
