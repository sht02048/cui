import "../styles/chat.css";
import "./block-stage.css";
import "./hosts.css";

import type { Block, BlockState } from "@cuikit/core";
import { type ReactNode, useCallback, useState } from "react";

import { withSurface } from "./a2ui-messages.ts";
import { A2uiPreview } from "./a2ui-preview.tsx";
import { ActionLog, type SentAction } from "./action-log.tsx";
import { JsonRenderPreview } from "./json-render-preview.tsx";
import type { BlockMessage } from "./preview.ts";
import { ControlRow, SegmentedControl } from "./segmented-control.tsx";
import { useHydrated } from "./use-hydrated.ts";

export const STATES = ["ready", "streaming", "invalid"] as const satisfies readonly BlockState[];

const VIEWS = ["Preview", "A2UI", "json-render"] as const;
const RENDERERS = ["A2UI", "json-render"] as const;
const HOSTS = ["light", "dark", "brand"] as const;

type Renderer = (typeof RENDERERS)[number];

const PREVIEWS = { A2UI: A2uiPreview, "json-render": JsonRenderPreview };

interface BlockStageProps {
  block: Block;
  message: BlockMessage;
  state: BlockState;
  userMessage: string;
  agentMessage: string;
  reply?: string | undefined;
  onEvent: (event: string, value: unknown) => void;
  children: ReactNode;
}

export function BlockStage({
  block,
  message,
  state,
  userMessage,
  agentMessage,
  reply,
  onEvent,
  children,
}: BlockStageProps) {
  const hydrated = useHydrated();
  const [view, setView] = useState<(typeof VIEWS)[number]>("Preview");
  const [renderer, setRenderer] = useState<Renderer>("A2UI");
  const [host, setHost] = useState<(typeof HOSTS)[number]>("light");
  const [actions, setActions] = useState<readonly SentAction[]>([]);

  const logEvent = useCallback(
    (event: string, value: unknown) => {
      setActions((previous) => [...previous, { renderer, event, value }]);
      onEvent(event, value);
    },
    [renderer, onEvent],
  );

  const Preview = PREVIEWS[renderer];
  const sent = {
    A2UI: withSurface(message.a2uiUpdates),
    "json-render": message.jsonRenderSpec,
  };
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
                block={block}
                message={message}
                streaming={state === "streaming"}
                onEvent={logEvent}
              />
            )}
            {reply !== undefined && <p className="chat-agent">{reply}</p>}
          </div>
        ) : (
          <pre className="stage-message" tabIndex={0} aria-label={`${view} message`}>
            {JSON.stringify(sent[view], null, 2)}
          </pre>
        )}
      </div>
      <ActionLog actions={actions} />
      <div className="controls">
        <ControlRow label="renderer" options={RENDERERS} value={renderer} onChange={setRenderer} />
        {children}
        <ControlRow label="host" options={HOSTS} value={host} onChange={setHost} />
      </div>
    </section>
  );
}
