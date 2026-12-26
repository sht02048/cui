import { useCallback, useEffect, useState } from "react";

import { A2uiExample } from "./a2ui-example.js";
import { type ActionHandler, ActionLog, type LoggedAction } from "./action-log.js";
import { type ApprovalOptions, STATUSES, TONES } from "./examples/approval-options.js";
import { JsonRenderExample } from "./json-render-example.js";
import { RadioGroup } from "./radio-group.js";

const THEMES = ["light", "dark"] as const;

export function App() {
  const [status, setStatus] = useState<ApprovalOptions["status"]>("pending");
  const [tone, setTone] = useState<ApprovalOptions["tone"]>("default");
  const [theme, setTheme] = useState<(typeof THEMES)[number]>("light");
  const [actions, setActions] = useState<readonly LoggedAction[]>([]);
  const logAction = useCallback<ActionHandler>((action) => {
    const sentAt = new Date();
    setActions((previous) => [...previous, { ...action, sentAt }]);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  return (
    <main>
      <h1>CUI playground</h1>
      <RadioGroup legend="Status" options={STATUSES} value={status} onChange={setStatus} />
      <RadioGroup legend="Tone" options={TONES} value={tone} onChange={setTone} />
      <RadioGroup legend="Theme" options={THEMES} value={theme} onChange={setTheme} />
      <div className="examples">
        <article aria-label="A2UI">
          <p>A2UI</p>
          <A2uiExample status={status} tone={tone} onAction={logAction} />
        </article>
        <article aria-label="json-render">
          <p>json-render</p>
          <JsonRenderExample status={status} tone={tone} onAction={logAction} />
        </article>
      </div>
      <ActionLog actions={actions} />
    </main>
  );
}
