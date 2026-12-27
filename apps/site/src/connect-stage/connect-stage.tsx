import { connect } from "@cuikit/registry/connect";
import { useCallback, useEffect, useMemo, useState } from "react";

import { BlockStage, STATES } from "../stage/block-stage.tsx";
import { ControlRow } from "../stage/segmented-control.tsx";
import {
  type ConnectOptions,
  SCENARIOS,
  SERVICES,
  STATUSES,
  toConnectMessage,
} from "./scenario.ts";

const SIGN_IN_TIME = 1400;

export function ConnectStage() {
  const [service, setService] = useState<ConnectOptions["service"]>("GitHub");
  const [status, setStatus] = useState<ConnectOptions["status"]>("pending");
  const [state, setState] = useState<ConnectOptions["state"]>("ready");
  const [signingIn, setSigningIn] = useState(false);

  const message = useMemo(
    () => toConnectMessage({ service, status, state }),
    [service, status, state],
  );

  useEffect(() => {
    if (!signingIn) {
      return undefined;
    }
    const timer = setTimeout(() => {
      setSigningIn(false);
      setStatus("connected");
    }, SIGN_IN_TIME);
    return () => clearTimeout(timer);
  }, [signingIn]);

  const signInAsHost = useCallback(() => {
    setStatus("connecting");
    setSigningIn(true);
  }, []);
  const chooseStatus = (next: ConnectOptions["status"]) => {
    setSigningIn(false);
    setStatus(next);
  };
  const chooseService = (next: ConnectOptions["service"]) => {
    chooseStatus("pending");
    setService(next);
  };

  return (
    <BlockStage
      block={connect}
      message={message}
      state={state}
      userMessage={SCENARIOS[service].userMessage}
      agentMessage={`I need your ${service} account for that.`}
      reply={
        state === "ready" && status === "connected"
          ? `${service} is connected. I'll carry on.`
          : undefined
      }
      onEvent={signInAsHost}
    >
      <ControlRow label="service" options={SERVICES} value={service} onChange={chooseService} />
      <ControlRow label="status" options={STATUSES} value={status} onChange={chooseStatus} />
      <ControlRow label="state" options={STATES} value={state} onChange={setState} />
    </BlockStage>
  );
}
