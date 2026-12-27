import "./copy-command.css";

import { useEffect, useState } from "react";

const LABELS = { idle: "Copy", copied: "Copied", failed: "Can't copy" };
const LABEL_DURATION = 2_000;

export function CopyCommand({ command }: { command: string }) {
  const [outcome, setOutcome] = useState<keyof typeof LABELS>("idle");

  useEffect(() => {
    if (outcome === "idle") {
      return undefined;
    }
    const timer = setTimeout(() => setOutcome("idle"), LABEL_DURATION);
    return () => clearTimeout(timer);
  }, [outcome]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(command);
      setOutcome("copied");
    } catch {
      setOutcome("failed");
    }
  };

  return (
    <div className="command">
      <code>{command}</code>
      <button type="button" onClick={() => void copy()}>
        <span aria-live="polite">{LABELS[outcome]}</span>
      </button>
    </div>
  );
}
