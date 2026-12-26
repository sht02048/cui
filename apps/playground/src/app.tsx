import { type AnswerStatus, answerStatusSchema } from "@cuikit/core";
import { useCallback, useState } from "react";

import { A2uiExample } from "./a2ui-example.js";
import { type ActionHandler, ActionLog, type LoggedAction } from "./action-log.js";
import { JsonRenderExample } from "./json-render-example.js";

export function App() {
  const [status, setStatus] = useState<AnswerStatus>("pending");
  const [actions, setActions] = useState<readonly LoggedAction[]>([]);
  const logAction = useCallback<ActionHandler>((action) => {
    const sentAt = new Date();
    setActions((previous) => [...previous, { ...action, sentAt }]);
  }, []);

  return (
    <main>
      <h1>CUI playground</h1>
      <fieldset>
        <legend>Status</legend>
        {answerStatusSchema.options.map((option) => (
          <label key={option}>
            <input
              type="radio"
              name="status"
              value={option}
              checked={option === status}
              onChange={() => setStatus(option)}
            />
            {option}
          </label>
        ))}
      </fieldset>
      <div className="examples">
        <article aria-label="A2UI">
          <p>A2UI</p>
          <A2uiExample status={status} onAction={logAction} />
        </article>
        <article aria-label="json-render">
          <p>json-render</p>
          <JsonRenderExample status={status} onAction={logAction} />
        </article>
      </div>
      <ActionLog actions={actions} />
    </main>
  );
}
