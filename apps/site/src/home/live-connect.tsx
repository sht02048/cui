import { connect } from "@cuikit/registry/connect";
import { useCallback, useEffect, useMemo, useState } from "react";

import { type ConnectOptions, SIGN_IN_TIME, toConnectMessage } from "../connect-stage/scenario.ts";
import { A2uiPreview } from "../stage/a2ui-preview.tsx";

export function LiveConnect() {
  const [status, setStatus] = useState<ConnectOptions["status"]>("pending");

  useEffect(() => {
    if (status !== "connecting") {
      return undefined;
    }
    const timer = setTimeout(() => setStatus("connected"), SIGN_IN_TIME);
    return () => clearTimeout(timer);
  }, [status]);

  const message = useMemo(
    () => toConnectMessage({ service: "GitHub", status, state: "ready" }),
    [status],
  );
  const signInAsHost = useCallback(() => setStatus("connecting"), []);

  return <A2uiPreview block={connect} message={message} streaming={false} onEvent={signInAsHost} />;
}
