"use client";

import { type AnswerStatus, implementBlock } from "@cuikit/core";
import { useId, useState } from "react";

import { approvalDefinition } from "./approval.schema.js";

const LOADING_LABEL = "Loading";
const INVALID_NOTICE = "This block can't be shown.";
const RESULT_MARKS: Record<Exclude<AnswerStatus, "pending">, string> = {
  answered: "✓",
  declined: "✕",
  expired: "–",
};
const RESULT_LABELS: Record<AnswerStatus, string> = {
  pending: "",
  answered: "Approved",
  declined: "Declined",
  expired: "Expired",
};

export const approval = implementBlock(
  approvalDefinition,
  function Approval({ state, props, emit }) {
    const titleId = useId();
    const [locked, setLocked] = useState(false);

    if (locked && props !== undefined && props.status !== "pending") {
      setLocked(false);
    }

    if (state === "streaming") {
      return <ApprovalPlaceholder />;
    }
    if (state === "invalid") {
      return (
        <section data-cui-slot="approval" data-cui-state="invalid">
          <p data-cui-slot="approval-invalid">{INVALID_NOTICE}</p>
        </section>
      );
    }

    const answer = (event: "approve" | "decline") => {
      setLocked(true);
      emit(event);
    };
    return (
      <section
        data-cui-slot="approval"
        data-cui-state="ready"
        data-cui-status={props.status}
        data-cui-tone={props.tone}
        aria-labelledby={titleId}
      >
        {props.status === "pending" ? null : (
          <span data-cui-slot="approval-result-mark" aria-hidden="true">
            {RESULT_MARKS[props.status]}
          </span>
        )}
        <p data-cui-slot="approval-result" aria-live="polite">
          {RESULT_LABELS[props.status]}
        </p>
        <h2 data-cui-slot="approval-title" id={titleId}>
          {props.title}
        </h2>
        {props.description === undefined ? null : (
          <p data-cui-slot="approval-description">{props.description}</p>
        )}
        {props.status === "pending" ? (
          <div data-cui-slot="approval-actions">
            <button
              data-cui-slot="approval-decline"
              type="button"
              disabled={locked}
              onClick={() => answer("decline")}
            >
              {props.declineLabel}
            </button>
            <button
              data-cui-slot="approval-approve"
              type="button"
              disabled={locked}
              onClick={() => answer("approve")}
            >
              {props.approveLabel}
            </button>
          </div>
        ) : null}
      </section>
    );
  },
);

function ApprovalPlaceholder() {
  return (
    <section
      data-cui-slot="approval"
      data-cui-state="streaming"
      aria-busy="true"
      aria-label={LOADING_LABEL}
    >
      <div data-cui-slot="approval-placeholder">
        <div data-cui-slot="approval-placeholder-title" />
        <div data-cui-slot="approval-placeholder-description" />
        <div data-cui-slot="approval-placeholder-actions">
          <div data-cui-slot="approval-placeholder-action" />
          <div data-cui-slot="approval-placeholder-action" />
        </div>
      </div>
    </section>
  );
}
