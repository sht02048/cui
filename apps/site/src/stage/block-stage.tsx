import "../styles/chat.css";
import "./block-stage.css";
import "./hosts.css";

import type { Block, BlockState } from "@cuikit/core";
import { type ReactNode, useCallback, useState } from "react";

import { withSurface } from "./a2ui-messages.ts";
import { A2uiPreview } from "./a2ui-preview.tsx";
import { ActionLog, type SentAction } from "./action-log.tsx";
import { CardPlace } from "./card-place.tsx";
import { type Host, HOSTS, toHostAttributes } from "./hosts.ts";
import { JsonRenderPreview } from "./json-render-preview.tsx";
import type { BlockMessage } from "./preview.ts";
import { ControlRow, SegmentedControl } from "./segmented-control.tsx";
import { useHydrated } from "./use-hydrated.ts";

export const STATES = ["ready", "streaming", "invalid"] as const satisfies readonly BlockState[];

const VIEWS = ["Preview", "A2UI", "json-render"] as const;
const RENDERERS = ["A2UI", "json-render"] as const;

type Renderer = (typeof RENDERERS)[number];

const PREVIEWS = { A2UI: A2uiPreview, "json-render": JsonRenderPreview };

export interface NextTurn {
  userMessage: string;
  agentMessage: string;
  message: BlockMessage;
}

interface BlockStageProps {
  block: Block;
  message: BlockMessage;
  state: BlockState;
  userMessage: string;
  agentMessage: string;
  reply?: string | undefined;
  nextTurn?: NextTurn | undefined;
  onEvent?: (event: string, value: unknown) => void;
  children: ReactNode;
}

export function BlockStage({
  block,
  message,
  state,
  userMessage,
  agentMessage,
  reply,
  nextTurn,
  onEvent,
  children,
}: BlockStageProps) {
  const hydrated = useHydrated();
  const [firstMessage] = useState(message);
  const [view, setView] = useState<(typeof VIEWS)[number]>("Preview");
  const [renderer, setRenderer] = useState<Renderer>("A2UI");
  const [host, setHost] = useState<Host>("light");
  const [actions, setActions] = useState<readonly SentAction[]>([]);

  const logEvent = useCallback(
    (event: string, value: unknown) => {
      setActions((previous) => [...previous, { renderer, event, value }]);
      onEvent?.(event, value);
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
      <div className="stage" data-testid="stage" {...toHostAttributes(host)}>
        <div className="stage-views">
          <SegmentedControl label="view" options={VIEWS} value={view} onChange={setView} />
        </div>
        {view === "Preview" ? (
          <div className="chat">
            <p className="chat-user">{userMessage}</p>
            <p className="chat-agent">{agentMessage}</p>
            <CardPlace block={block} isFirstCard={message === firstMessage}>
              <Preview
                key={`${renderer} ${state}`}
                block={block}
                message={message}
                streaming={state === "streaming"}
                onEvent={logEvent}
              />
            </CardPlace>
            {reply !== undefined && <p className="chat-agent">{reply}</p>}
            {nextTurn !== undefined && (
              <>
                <p className="chat-user">{nextTurn.userMessage}</p>
                <p className="chat-agent">{nextTurn.agentMessage}</p>
                {hydrated && (
                  <Preview
                    key={renderer}
                    block={block}
                    message={nextTurn.message}
                    streaming={false}
                    onEvent={logEvent}
                  />
                )}
              </>
            )}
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
