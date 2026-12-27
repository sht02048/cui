import type { AnswerStatus } from "@cuikit/core";
import { draft } from "@cuikit/registry/draft";
import { useCallback, useMemo, useState } from "react";

import { parseSentText, type SentText, toDraftMessage } from "../draft-stage/scenario.ts";
import { A2uiPreview } from "../stage/a2ui-preview.tsx";

export function LiveDraft() {
  const [status, setStatus] = useState<AnswerStatus>("pending");
  const [sentText, setSentText] = useState<SentText>();

  const message = useMemo(
    () => toDraftMessage({ kind: "email", status, state: "ready", sentText }),
    [status, sentText],
  );
  const answerAsAgent = useCallback((event: string, value: unknown) => {
    if (event === "send") {
      setSentText(parseSentText(value));
      setStatus("answered");
    } else {
      setStatus("declined");
    }
  }, []);

  return <A2uiPreview block={draft} message={message} streaming={false} onEvent={answerAsAgent} />;
}
