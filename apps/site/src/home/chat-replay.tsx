import "../styles/chat.css";
import "./chat-replay.css";

import type { AnswerStatus } from "@cuikit/core";
import { approval } from "@cuikit/registry/approval";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { toApprovalMessage } from "../approval-stage/message.ts";
import { findAnswer, SCENARIOS, toSentApproval } from "../approval-stage/scenario.ts";
import { A2uiPreview } from "../stage/a2ui-preview.tsx";
import { findTimedStep, hasReached, type Moment } from "./moments.ts";
import { usePrerendering } from "./use-prerendering.ts";
import { useReducedMotion } from "./use-reduced-motion.ts";

const { userMessage, agentMessage } = SCENARIOS.default;

const REPLIES: Partial<Record<AnswerStatus, string>> = {
  answered: "Deploying. I'll tell you when it's live.",
  declined: "OK, I won't deploy.",
};

export function ChatReplay() {
  const [run, setRun] = useState(0);
  const frame = useRef<HTMLElement>(null);

  const replay = () => {
    setRun((previous) => previous + 1);
    frame.current?.focus();
  };

  return (
    <section ref={frame} className="replay" aria-label="Example chat" tabIndex={-1}>
      <Conversation key={run} onReplay={replay} />
    </section>
  );
}

function Conversation({ onReplay }: { onReplay: () => void }) {
  const reducedMotion = useReducedMotion();
  const prerendering = usePrerendering();
  const [played, setPlayed] = useState<Moment>("asked");
  const [status, setStatus] = useState<AnswerStatus>("pending");
  const moment = reducedMotion && !hasReached(played, "waiting") ? "waiting" : played;
  const streaming = moment === "arriving";

  useEffect(() => {
    const next = findTimedStep(moment);
    if (next === undefined || prerendering) {
      return undefined;
    }
    const timer = setTimeout(() => setPlayed(next.moment), next.delay);
    return () => clearTimeout(timer);
  }, [moment, prerendering]);

  const message = useMemo(
    () =>
      toApprovalMessage(
        toSentApproval({ status, tone: "default", state: streaming ? "streaming" : "ready" }),
      ),
    [status, streaming],
  );
  const answerAsAgent = useCallback((event: string) => {
    const answer = findAnswer(event);
    if (answer !== undefined) {
      setStatus(answer);
      setPlayed("answered");
    }
  }, []);

  return (
    <>
      <div className="chat">
        <p className="chat-user">{userMessage}</p>
        {hasReached(moment, "announced") && <p className="chat-agent">{agentMessage}</p>}
        {hasReached(moment, "arriving") && (
          <div className="chat-block">
            <A2uiPreview
              block={approval}
              message={message}
              streaming={streaming}
              onEvent={answerAsAgent}
            />
          </div>
        )}
        {hasReached(moment, "finished") && <p className="chat-agent">{REPLIES[status]}</p>}
      </div>
      {hasReached(moment, "finished") && (
        <button className="replay-button" type="button" onClick={onReplay}>
          <span aria-hidden="true">↻ </span>replay
        </button>
      )}
    </>
  );
}
