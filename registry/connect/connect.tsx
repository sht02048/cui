"use client";

import { implementBlock } from "@cuikit/core";
import { useId, useState } from "react";
import type { z } from "zod";

import { connectDefinition } from "./connect.schema.js";

type ConnectProps = z.output<typeof connectDefinition.props>;
type ConnectStatus = ConnectProps["status"];

const LOADING_LABEL = "Loading";
const INVALID_NOTICE = "This block can't be shown.";
const DEFAULT_ERROR = "Sign-in didn't finish";
const RESULT_MARK = "✓";
const RESULT_LABELS: Record<ConnectStatus, string> = {
  pending: "",
  connecting: "Connecting",
  failed: "",
  connected: "Connected",
};

export const connect = implementBlock(connectDefinition, function Connect({ state, props, emit }) {
  const titleId = useId();
  const [lockedStatus, setLockedStatus] = useState<ConnectStatus>();

  if (lockedStatus !== undefined && props !== undefined && props.status !== lockedStatus) {
    setLockedStatus(undefined);
  }

  if (state === "streaming") {
    return <ConnectPlaceholder />;
  }
  if (state === "invalid") {
    return (
      <section data-cui-slot="connect" data-cui-state="invalid">
        <div data-cui-slot="connect-card">
          <p data-cui-slot="connect-invalid">{INVALID_NOTICE}</p>
        </div>
      </section>
    );
  }

  const { service, account, status } = props;
  const connected = status === "connected";
  const signIn = () => {
    setLockedStatus(status);
    emit("connect");
  };
  return (
    <section
      data-cui-slot="connect"
      data-cui-state="ready"
      data-cui-status={status}
      aria-labelledby={titleId}
    >
      <div data-cui-slot="connect-card">
        {connected ? (
          <span data-cui-slot="connect-result-mark" aria-hidden="true">
            {RESULT_MARK}
          </span>
        ) : (
          <ServiceIcon service={service} iconUrl={props.iconUrl} />
        )}
        <p data-cui-slot="connect-result" aria-live="polite">
          {RESULT_LABELS[status]}
        </p>
        <h2 data-cui-slot="connect-title" id={titleId}>
          {connected ? toRecordTitle(service, account) : `Connect ${service}`}
        </h2>
        {connected ? null : (
          <>
            <p data-cui-slot="connect-reason" aria-live="polite">
              {status === "failed" ? props.error || DEFAULT_ERROR : props.reason}
            </p>
            <ConnectButton status={status} locked={lockedStatus !== undefined} onClick={signIn} />
          </>
        )}
      </div>
      {connected ? null : <Permissions service={service} scopes={props.scopes} />}
    </section>
  );
});

const toRecordTitle = (service: string, account: string | undefined) =>
  account ? `${service} · ${account}` : service;

function ServiceIcon({ service, iconUrl }: { service: string; iconUrl: string | undefined }) {
  const [brokenUrl, setBrokenUrl] = useState<string>();

  return (
    <span data-cui-slot="connect-icon" aria-hidden="true">
      {iconUrl && iconUrl !== brokenUrl ? (
        <img
          data-cui-slot="connect-icon-image"
          src={iconUrl}
          alt=""
          onError={() => setBrokenUrl(iconUrl)}
        />
      ) : (
        Array.from(service.trim())[0]?.toUpperCase()
      )}
    </span>
  );
}

interface ConnectButtonProps {
  status: Exclude<ConnectStatus, "connected">;
  locked: boolean;
  onClick: () => void;
}

function ConnectButton({ status, locked, onClick }: ConnectButtonProps) {
  const connecting = status === "connecting";
  return (
    <button
      data-cui-slot="connect-button"
      type="button"
      disabled={locked || connecting}
      aria-label={connecting ? "Connecting" : undefined}
      onClick={onClick}
    >
      {connecting ? <span data-cui-slot="connect-spinner" /> : null}
      {status === "pending" ? "Connect" : null}
      {status === "failed" ? "Try again" : null}
    </button>
  );
}

function Permissions({ service, scopes }: { service: string; scopes: readonly string[] }) {
  const [open, setOpen] = useState(false);
  const signInNote = `You sign in on ${service}`;

  if (scopes.length === 0) {
    return <p data-cui-slot="connect-note">{signInNote}</p>;
  }
  return (
    <details
      data-cui-slot="connect-permissions"
      data-cui-open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary data-cui-slot="connect-permissions-summary">
        {`${scopes.length} ${scopes.length === 1 ? "permission" : "permissions"} · ${signInNote}`}
        <span data-cui-slot="connect-permissions-mark" aria-hidden="true">
          ›
        </span>
      </summary>
      <ul data-cui-slot="connect-permissions-list">
        {scopes.map((scope, index) => (
          <li key={index}>{scope}</li>
        ))}
      </ul>
    </details>
  );
}

function ConnectPlaceholder() {
  return (
    <section
      data-cui-slot="connect"
      data-cui-state="streaming"
      aria-busy="true"
      aria-label={LOADING_LABEL}
    >
      <div data-cui-slot="connect-card">
        <div data-cui-slot="connect-placeholder-icon" />
        <div data-cui-slot="connect-placeholder-title" />
        <div data-cui-slot="connect-placeholder-reason" />
      </div>
    </section>
  );
}
