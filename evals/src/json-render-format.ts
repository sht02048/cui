import { type Block, readBlock } from "@cuikit/core";
import { createCatalog, customRules } from "@cuikit/json-render/catalog";
import {
  applySpecPatch,
  resolveElementProps,
  type Spec,
  type SpecStreamLine,
  splitSpecText,
  validateSpec,
} from "@json-render/core";
import { z } from "zod";

import type { AgentFormat, AgentOutput, OutputBlock } from "./agent-output.js";

const specSchema = z.object({
  elements: z.record(
    z.string(),
    z.object({ type: z.string(), props: z.record(z.string(), z.unknown()).default({}) }),
  ),
  state: z.record(z.string(), z.unknown()).default({}),
});

function compileSpec(patches: readonly SpecStreamLine[]): Spec {
  const spec: Spec = { root: "", elements: {} };
  for (const patch of patches) {
    applySpecPatch(spec, patch);
  }
  return spec;
}

function readElements(spec: Spec, blocks: readonly Block[]): OutputBlock[] {
  const { elements, state } = specSchema.parse(spec);
  const problems = validateSpec(spec, { checkOrphans: true }).issues.filter(
    ({ severity, code }) => severity === "error" || code === "orphaned_element",
  );
  if (problems.length > 0) {
    throw new Error(problems.map(({ message }) => message).join("\n"));
  }
  return Object.values(elements).map(({ type, props }) => {
    const block = blocks.find(({ name }) => name === type);
    if (block === undefined) {
      throw new Error(`The catalog has no component ${type}.`);
    }
    const reading = readBlock(block, resolveElementProps(props, { stateModel: state }), {
      streaming: false,
    });
    if (reading.state !== "ready") {
      throw new Error(`The props of ${type} are not valid: ${JSON.stringify(props)}`);
    }
    return { name: type, props: reading.props };
  });
}

export function createJsonRenderFormat(blocks: readonly Block[], hostPrompt: string): AgentFormat {
  const systemPrompt = createCatalog(blocks).prompt({
    system: hostPrompt,
    mode: "inline",
    customRules,
  });

  const readOutput = (text: string): AgentOutput => {
    const { segments, invalid } = splitSpecText(text);
    if (invalid.length > 0) {
      return { kind: "unreadable", reason: `Not a JSON patch: ${invalid.join("\n")}` };
    }
    const patches = segments.flatMap((segment) => (segment.type === "patch" ? segment.patch : []));
    if (patches.length === 0) {
      return { kind: "text" };
    }
    try {
      return { kind: "ui", blocks: readElements(compileSpec(patches), blocks) };
    } catch (error) {
      const reason = error instanceof z.ZodError ? z.prettifyError(error) : String(error);
      return { kind: "unreadable", reason };
    }
  };

  return { systemPrompt, readOutput };
}
