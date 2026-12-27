import "../styles/chat.css";
import "./approval-stage.css";
import "./hosts.css";

import { useCallback, useMemo, useState } from "react";

import { toA2uiMessages } from "./a2ui-messages.ts";
import { A2uiPreview } from "./a2ui-preview.tsx";
import { ActionLog, type SentAction } from "./action-log.tsx";
import { JsonRenderPreview } from "./json-render-preview.tsx";
import { toJsonRenderSpec } from "./json-render-spec.ts";
import {
  type ApprovalOptions,
  findAnswer,
  SCENARIOS,
  STATES,
  STATUSES,
  toSentApproval,
  TONES,
} from "./scenario.ts";
import { ControlRow, SegmentedControl } from "./segmented-control.tsx";
import { useHydrated } from "./use-hydrated.ts";

const VIEWS = ["Preview", "A2UI", "json-render"] as const;
const RENDERERS = ["A2UI", "json-render"] as const;
const HOSTS = ["light", "dark", "brand"] as const;

type Renderer = (typeof RENDERERS)[number];

const PREVIEWS = { A2UI: A2uiPreview, "json-render": JsonRenderPreview };
const MESSAGES = { A2UI: toA2uiMessages, "json-render": toJsonRenderSpec };

export function ApprovalStage() {
  const hydrated = useHydrated();
  const [view, setView] = useState<(typeof VIEWS)[number]>("Preview");
  const [renderer, setRenderer] = useState<Renderer>("A2UI");
  const [host, setHost] = useState<(typeof HOSTS)[number]>("light");
  const [status, setStatus] = useState<ApprovalOptions["status"]>("pending");
  const [tone, setTone] = useState<ApprovalOptions["tone"]>("default");
  const [state, setState] = useState<ApprovalOptions["state"]>("ready");
  const [actions, setActions] = useState<readonly SentAction[]>([]);

  const approval = useMemo(() => toSentApproval({ status, tone, state }), [status, tone, state]);
  const answerAsAgent = useCallback(
    (event: string) => {
      setActions((previous) => [...previous, { renderer, event }]);
      setStatus((previous) => findAnswer(event) ?? previous);
    },
    [renderer],
  );

  const Preview = PREVIEWS[renderer];
  const { userMessage, agentMessage } = SCENARIOS[tone];
  return (
    <section aria-label="Live example">
      <div
        className="stage"
        data-testid="stage"
        data-host={host}
        data-theme={host === "dark" ? "dark" : undefined}
      >
        <div className="stage-views">
          <SegmentedControl label="view" options={VIEWS} value={view} onChange={setView} />
        </div>
        {view === "Preview" ? (
          <div className="chat">
            <p className="chat-user">{userMessage}</p>
            <p className="chat-agent">{agentMessage}</p>
            {hydrated && (
              <Preview
                key={`${renderer} ${state}`}
                approval={approval}
                streaming={state === "streaming"}
                onEvent={answerAsAgent}
              />
            )}
          </div>
        ) : (
          <pre className="stage-message" tabIndex={0} aria-label={`${view} message`}>
            {JSON.stringify(MESSAGES[view](approval), null, 2)}
          </pre>
        )}
      </div>
      <ActionLog actions={actions} />
      <div className="controls">
        <ControlRow label="renderer" options={RENDERERS} value={renderer} onChange={setRenderer} />
        <ControlRow label="status" options={STATUSES} value={status} onChange={setStatus} />
        <ControlRow label="tone" options={TONES} value={tone} onChange={setTone} />
        <ControlRow label="state" options={STATES} value={state} onChange={setState} />
        <ControlRow label="host" options={HOSTS} value={host} onChange={setHost} />
      </div>
    </section>
  );
}
