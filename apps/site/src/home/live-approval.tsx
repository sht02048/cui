import { useCallback, useMemo, useState } from "react";

import { A2uiPreview } from "../approval-stage/a2ui-preview.tsx";
import { type ApprovalOptions, findAnswer, toSentApproval } from "../approval-stage/scenario.ts";

export function LiveApproval({ tone, state, status: firstStatus }: ApprovalOptions) {
  const [status, setStatus] = useState(firstStatus);

  const approval = useMemo(() => toSentApproval({ status, tone, state }), [status, tone, state]);
  const answerAsAgent = useCallback(
    (event: string) => setStatus((previous) => findAnswer(event) ?? previous),
    [],
  );

  return (
    <A2uiPreview approval={approval} streaming={state === "streaming"} onEvent={answerAsAgent} />
  );
}
