import { type SelectorComponent, type TokenOrValue, transform } from "lightningcss";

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
  "--cui-format-pdf",
  "--cui-format-docx",
  "--cui-format-xlsx",
  "--cui-format-csv",
  "--cui-format-pptx",
  "--cui-format-md",
  "--cui-format-image",
  "--cui-format-video",
  "--cui-format-archive",
  "--cui-format-page",
  "--cui-format-file",
  "--cui-radius-surface",
  "--cui-radius-control",
  "--cui-font-family",
  "--cui-space-1",
  "--cui-space-2",
  "--cui-space-3",
  "--cui-space-4",
  "--cui-space-5",
];

const ALLOWED_STATES = new Set(["hover", "active", "focus-visible", "focus-within", "disabled"]);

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

function isColorName(name: string): boolean {
  let found = false;
  transform({
    filename: "color.css",
    code: Buffer.from(`a { color: ${name} }`),
    errorRecovery: true,
    visitor: {
      Color(color) {
        found ||= typeof color === "string" || color.type !== "currentcolor";
      },
    },
  });
  return found;
}

function usesVariable(fallback: readonly TokenOrValue[]): boolean {
  return fallback.some(
    (part) =>
      part.type === "var" || (part.type === "function" && usesVariable(part.value.arguments)),
  );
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
        } else if (usesVariable(fallback)) {
          problems.push(`The default of \`${ident}\` is another variable.`);
        }
        return { type: "color", value: { type: "currentcolor" } };
      },
    },
  }).code;
  const words = new Set<string>();
  transform({
    filename: "block.css",
    code: withoutVariables,
    visitor: {
      Token: {
        ident({ value }) {
          words.add(value);
        },
      },
      Color(color) {
        if (typeof color === "string" || color.type !== "currentcolor") {
          problems.push("A color is written outside a `--cui-*` default.");
        }
      },
    },
  });
  if ([...words].some(isColorName)) {
    problems.push("A color is written outside a `--cui-*` default.");
  }
  for (const feature of ["prefers-color-scheme", "light-dark("]) {
    if (css.includes(feature)) {
      problems.push(`\`${feature}\` is used.`);
    }
  }
  return problems;
}
