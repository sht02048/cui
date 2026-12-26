import type { z } from "zod";

import type { BlockDefinition } from "./block-definition.js";
import type { BlockIssue } from "./block-error.js";

/**
 * How much of a block has arrived. `streaming`: the agent is still sending values. `ready`: the
 * props are complete and valid. `invalid`: the agent finished, but the props cannot be shown.
 */
export type BlockState = "streaming" | "ready" | "invalid";

/** What {@link readBlock} found. `props` exists only when the block is `ready`. */
export type BlockReading<Props> =
  | { state: "ready"; props: Props }
  | { state: "streaming"; props: undefined }
  | { state: "invalid"; props: undefined; issues: readonly BlockIssue[] };

/** Options for {@link readBlock}. */
export interface ReadBlockOptions {
  /** Whether the agent may still send values for this block. */
  streaming: boolean;
}

function toPointer(path: readonly PropertyKey[]): string {
  return path
    .map((segment) => `/${String(segment).replaceAll("~", "~0").replaceAll("/", "~1")}`)
    .join("");
}

/**
 * Decides the state of a block from the values that have arrived.
 *
 * Until the agent finishes, a missing or invalid value counts as not here yet, because a later
 * message can still replace it.
 */
export function readBlock<Props extends z.ZodObject>(
  definition: BlockDefinition<Props>,
  values: Readonly<Record<string, unknown>>,
  { streaming }: ReadBlockOptions,
): BlockReading<z.output<Props>> {
  const parsed = definition.props.safeParse(values);
  const shape: Readonly<Record<string, z.ZodType>> = definition.props.shape;
  const missing = definition.requiredForRender.filter(
    (name) => values[name] === undefined && shape[name]?.safeParse(undefined).data === undefined,
  );
  if (parsed.success && missing.length === 0) {
    return { state: "ready", props: parsed.data };
  }
  if (streaming) {
    return { state: "streaming", props: undefined };
  }
  const issues = (parsed.error?.issues ?? []).map(({ path, message }) => ({
    path: toPointer(path),
    message,
  }));
  const unreported = missing
    .map((name) => ({ path: toPointer([name]), message: "Required to show the block." }))
    .filter(({ path }) => !issues.some((issue) => issue.path === path));
  return { state: "invalid", props: undefined, issues: [...issues, ...unreported] };
}
