import { approval } from "@cuikit/registry/approval";
import { useCallback, useMemo, useState } from "react";

import { BlockStage, STATES } from "../stage/block-stage.tsx";
import { ControlRow } from "../stage/segmented-control.tsx";
import { toApprovalMessage } from "./message.ts";
import {
  type ApprovalOptions,
  findAnswer,
  SCENARIOS,
  STATUSES,
  toSentApproval,
  TONES,
} from "./scenario.ts";

export function ApprovalStage() {
  const [status, setStatus] = useState<ApprovalOptions["status"]>("pending");
  const [tone, setTone] = useState<ApprovalOptions["tone"]>("default");
  const [state, setState] = useState<ApprovalOptions["state"]>("ready");

  const message = useMemo(
    () => toApprovalMessage(toSentApproval({ status, tone, state })),
    [status, tone, state],
  );
  const answerAsAgent = useCallback(
    (event: string) => setStatus((previous) => findAnswer(event) ?? previous),
    [],
  );

  const { userMessage, agentMessage } = SCENARIOS[tone];
  return (
    <BlockStage
      block={approval}
      message={message}
      state={state}
      userMessage={userMessage}
      agentMessage={agentMessage}
      onEvent={answerAsAgent}
    >
      <ControlRow label="status" options={STATUSES} value={status} onChange={setStatus} />
      <ControlRow label="tone" options={TONES} value={tone} onChange={setTone} />
      <ControlRow label="state" options={STATES} value={state} onChange={setState} />
    </BlockStage>
  );
}
