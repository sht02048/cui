import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { z } from "zod";

const messageSchema = z.strictObject({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1),
});

const expectedBlockSchema = z.strictObject({
  name: z.string().min(1),
  props: z.record(z.string(), z.json()).default({}),
});

const evalCaseSchema = z
  .strictObject({
    description: z.string().trim().min(1),
    renderers: z.array(z.enum(["a2ui", "json-render"])).min(1),
    conversation: z.array(messageSchema).min(1),
    requiredBlocks: z.array(expectedBlockSchema).default([]),
    forbiddenBlocks: z.array(z.string().min(1)).default([]),
    noUi: z.boolean().default(false),
  })
  .refine(({ conversation }) => conversation[0]?.role === "user", {
    message: "The conversation must start with a user message.",
  })
  .refine(({ conversation }) => conversation.at(-1)?.role === "user", {
    message: "The conversation must end with a user message, which the agent answers.",
  })
  .refine(
    ({ requiredBlocks, forbiddenBlocks, noUi }) =>
      noUi || requiredBlocks.length > 0 || forbiddenBlocks.length > 0,
    { message: "Set `requiredBlocks`, `forbiddenBlocks`, or `noUi`." },
  )
  .refine(({ requiredBlocks, noUi }) => !noUi || requiredBlocks.length === 0, {
    message: "A case with `noUi` cannot have `requiredBlocks`.",
  })
  .refine(
    ({ requiredBlocks, forbiddenBlocks }) =>
      requiredBlocks.every(({ name }) => !forbiddenBlocks.includes(name)),
    { message: "A block cannot be both required and forbidden." },
  );

export type EvalCase = z.output<typeof evalCaseSchema>;
export type Message = EvalCase["conversation"][number];
export type RendererName = EvalCase["renderers"][number];
export type Expectation = Pick<EvalCase, "requiredBlocks" | "forbiddenBlocks" | "noUi">;
export type NamedCase = EvalCase & { name: string };

export const CASES_DIRECTORY = join(import.meta.dirname, "../cases");

export function parseCase(name: string, json: string): NamedCase {
  try {
    return { name, ...evalCaseSchema.parse(JSON.parse(json)) };
  } catch (error) {
    const reason = error instanceof z.ZodError ? z.prettifyError(error) : String(error);
    throw new Error(`Invalid case ${name}: ${reason}`, { cause: error });
  }
}

export function loadCases(directory: string): NamedCase[] {
  return readdirSync(directory)
    .filter((file) => file.endsWith(".json"))
    .toSorted()
    .map((file) => parseCase(basename(file, ".json"), readFileSync(join(directory, file), "utf8")));
}
