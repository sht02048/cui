import { approval } from "@cuikit/registry/approval";
import { useCallback, useMemo, useState } from "react";

import { toApprovalMessage } from "../approval-stage/message.ts";
import { type ApprovalOptions, findAnswer, toSentApproval } from "../approval-stage/scenario.ts";
import { A2uiPreview } from "../stage/a2ui-preview.tsx";

export function LiveApproval({ tone, state, status: firstStatus }: ApprovalOptions) {
  const [status, setStatus] = useState(firstStatus);

  const message = useMemo(
    () => toApprovalMessage(toSentApproval({ status, tone, state })),
    [status, tone, state],
  );
  const answerAsAgent = useCallback(
    (event: string) => setStatus((previous) => findAnswer(event) ?? previous),
    [],
  );

  return (
    <A2uiPreview
      block={approval}
      message={message}
      streaming={state === "streaming"}
      onEvent={answerAsAgent}
    />
  );
}
