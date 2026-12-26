import { type SelectorComponent, transform } from "lightningcss";

export const TOKENS = [
  "--cui-background",
  "--cui-foreground",
  "--cui-muted",
  "--cui-muted-foreground",
  "--cui-primary",
  "--cui-primary-foreground",
  "--cui-destructive",
  "--cui-destructive-foreground",
  "--cui-border",
  "--cui-ring",
  "--cui-radius",
  "--cui-font-family",
  "--cui-space-1",
  "--cui-space-2",
  "--cui-space-3",
  "--cui-space-4",
];

const ALLOWED_STATES = new Set(["hover", "active", "focus-visible", "disabled"]);

function isAllowedPart(part: SelectorComponent): boolean {
  if (part.type === "attribute") {
    return part.name.startsWith("data-cui-");
  }
  if (part.type !== "pseudo-class") {
    return part.type === "combinator";
  }
  return part.kind === "not" || part.kind === "where"
    ? part.selectors.every((selector) => selector.every(isAllowedPart))
    : ALLOWED_STATES.has(part.kind);
}

function hasZeroSpecificity(selector: readonly SelectorComponent[]): boolean {
  return selector.every((part) => part.type === "pseudo-class" && part.kind === "where");
}

export function findCssProblems(css: string): string[] {
  const problems: string[] = [];
  const withoutVariables = transform({
    filename: "block.css",
    code: Buffer.from(css),
    visitor: {
      Rule: {
        style({ value: { selectors } }) {
          if (!selectors.every(hasZeroSpecificity)) {
            problems.push("A selector is not wrapped in `:where()`.");
          }
          if (!selectors.every((selector) => selector.every(isAllowedPart))) {
            problems.push("A selector uses something other than `data-cui-*` attributes.");
          }
        },
      },
      Declaration: {
        custom({ name }) {
          if (name.startsWith("--")) {
            problems.push(`\`${name}\` is declared.`);
          }
        },
      },
      Variable({ name: { ident }, fallback }) {
        if (!TOKENS.includes(ident)) {
          problems.push(`\`${ident}\` is not a CUI token.`);
        }
        if (fallback === undefined || fallback === null) {
          problems.push(`\`${ident}\` has no default value.`);
        }
        return { type: "color", value: { type: "currentcolor" } };
      },
    },
  }).code;
  transform({
    filename: "block.css",
    code: withoutVariables,
    visitor: {
      Color(color) {
        if (typeof color === "string" || color.type !== "currentcolor") {
          problems.push("A color is written outside a `--cui-*` default.");
        }
      },
    },
  });
  if (css.includes("prefers-color-scheme")) {
    problems.push("`prefers-color-scheme` is used.");
  }
  return problems;
}
