import type { Block } from "@cuikit/core";
import { createCatalog, customRules } from "@cuikit/json-render/catalog";
import {
  applySpecPatch,
  formatSpecIssues,
  type Spec,
  type SpecStreamLine,
  splitSpecText,
  validateSpec,
} from "@json-render/core";
import { z } from "zod";

import type { AgentFormat, AgentOutput } from "./agent-output.js";

const elementsSchema = z.record(
  z.string(),
  z.object({ type: z.string(), props: z.record(z.string(), z.unknown()).default({}) }),
);

function readSpec(patches: readonly SpecStreamLine[]): AgentOutput {
  const spec: Spec = { root: "", elements: {} };
  try {
    for (const patch of patches) {
      applySpecPatch(spec, patch);
    }
    const elements = elementsSchema.parse(spec.elements);
    const { valid, issues } = validateSpec(spec);
    return valid
      ? {
          kind: "ui",
          blocks: Object.values(elements).map(({ type, props }) => ({ name: type, props })),
        }
      : { kind: "unreadable", reason: formatSpecIssues(issues) };
  } catch (error) {
    const reason = error instanceof z.ZodError ? z.prettifyError(error) : String(error);
    return { kind: "unreadable", reason };
  }
}

function readOutput(text: string): AgentOutput {
  const { segments, invalid } = splitSpecText(text);
  const patches = segments.flatMap((segment) => (segment.type === "patch" ? segment.patch : []));
  if (patches.length > 0) {
    return readSpec(patches);
  }
  return invalid.length > 0
    ? { kind: "unreadable", reason: "The spec fence has no JSON patch." }
    : { kind: "text" };
}

export function createJsonRenderFormat(blocks: readonly Block[], hostPrompt: string): AgentFormat {
  const systemPrompt = createCatalog(blocks).prompt({
    system: hostPrompt,
    mode: "inline",
    customRules,
  });
  return { systemPrompt, readOutput };
}
