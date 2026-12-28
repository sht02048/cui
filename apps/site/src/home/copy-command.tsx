import "./copy-command.css";

import { useEffect, useState } from "react";

import {
  COPY_OUTCOME_DURATION,
  COPY_OUTCOME_LABELS,
  type CopyOutcome,
  copyText,
} from "../copy-outcome.ts";

export function CopyCommand({ command }: { command: string }) {
  const [outcome, setOutcome] = useState<CopyOutcome>("idle");

  useEffect(() => {
    if (outcome === "idle") {
      return undefined;
    }
    const timer = setTimeout(() => setOutcome("idle"), COPY_OUTCOME_DURATION);
    return () => clearTimeout(timer);
  }, [outcome]);

  const copy = async () => setOutcome(await copyText(command));

  return (
    <div className="command">
      <code>{command}</code>
      <button type="button" onClick={() => void copy()}>
        <span aria-live="polite">{COPY_OUTCOME_LABELS[outcome]}</span>
      </button>
    </div>
  );
}
