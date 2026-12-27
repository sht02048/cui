import type { AnswerStatus } from "@cuikit/core";
import { approval } from "@cuikit/registry/approval";
import { useCallback, useMemo, useState } from "react";

import { toApprovalMessage } from "../approval-stage/message.ts";
import { findAnswer, toSentApproval } from "../approval-stage/scenario.ts";
import { A2uiPreview } from "../stage/a2ui-preview.tsx";

export function LiveApproval() {
  const [status, setStatus] = useState<AnswerStatus>("pending");

  const message = useMemo(
    () => toApprovalMessage(toSentApproval({ status, tone: "default", state: "ready" })),
    [status],
  );
  const answerAsAgent = useCallback(
    (event: string) => setStatus((previous) => findAnswer(event) ?? previous),
    [],
  );

  return (
    <A2uiPreview block={approval} message={message} streaming={false} onEvent={answerAsAgent} />
  );
}
