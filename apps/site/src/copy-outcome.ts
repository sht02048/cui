export type CopyOutcome = "idle" | "copied" | "failed";

export const COPY_OUTCOME_DURATION = 2_000;

export const COPY_OUTCOME_LABELS = {
  idle: "Copy",
  copied: "Copied",
  failed: "Can't copy",
} satisfies Record<CopyOutcome, string>;

export async function copyText(text: string): Promise<Exclude<CopyOutcome, "idle">> {
  try {
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch {
    return "failed";
  }
}
