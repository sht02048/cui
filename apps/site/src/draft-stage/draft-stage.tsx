import { draft } from "@cuikit/registry/draft";
import { useCallback, useMemo, useState } from "react";

import { BlockStage, STATES } from "../stage/block-stage.tsx";
import { ControlRow } from "../stage/segmented-control.tsx";
import {
  type DraftOptions,
  KINDS,
  parseSentText,
  SCENARIOS,
  type SentText,
  STATUSES,
  toDraftMessage,
} from "./scenario.ts";

export function DraftStage() {
  const [kind, setKind] = useState<DraftOptions["kind"]>("email");
  const [status, setStatus] = useState<DraftOptions["status"]>("pending");
  const [state, setState] = useState<DraftOptions["state"]>("ready");
  const [sentText, setSentText] = useState<SentText>();

  const message = useMemo(
    () => toDraftMessage({ kind, status, state, sentText }),
    [kind, status, state, sentText],
  );

  const answerAsAgent = useCallback((event: string, value: unknown) => {
    if (event === "send") {
      setSentText(parseSentText(value));
      setStatus("answered");
    } else {
      setStatus("declined");
    }
  }, []);
  const chooseStatus = (next: DraftOptions["status"]) => {
    setSentText(undefined);
    setStatus(next);
  };
  const chooseKind = (next: DraftOptions["kind"]) => {
    chooseStatus("pending");
    setKind(next);
  };

  const { userMessage, agentMessage } = SCENARIOS[kind];
  return (
    <BlockStage
      block={draft}
      message={message}
      state={state}
      userMessage={userMessage}
      agentMessage={agentMessage}
      reply={state === "ready" && status === "answered" ? toReply(sentText) : undefined}
      onEvent={answerAsAgent}
    >
      <ControlRow label="kind" options={KINDS} value={kind} onChange={chooseKind} />
      <ControlRow label="status" options={STATUSES} value={status} onChange={chooseStatus} />
      <ControlRow label="state" options={STATES} value={state} onChange={setState} />
    </BlockStage>
  );
}

const toReply = (sentText: SentText | undefined) =>
  sentText?.edited ? "Sent with your edits. I'll write like that next time." : "Sent.";
