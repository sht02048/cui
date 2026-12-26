"use client";

import { implementBlock } from "@cuikit/core";
import { useId } from "react";

import { approvalDefinition } from "./approval.schema.js";

const LOADING_LABEL = "Loading";
const INVALID_NOTICE = "This block can't be shown.";

export const approval = implementBlock(
  approvalDefinition,
  function Approval({ state, props, emit }) {
    const titleId = useId();

    if (state === "streaming") {
      return <ApprovalPlaceholder />;
    }
    if (state === "invalid") {
      return <p>{INVALID_NOTICE}</p>;
    }

    const disabled = props.status !== "pending";
    return (
      <section aria-labelledby={titleId}>
        <h2 id={titleId}>{props.title}</h2>
        {props.description === undefined ? null : <p>{props.description}</p>}
        <button type="button" disabled={disabled} onClick={() => emit("approve")}>
          {props.approveLabel}
        </button>
        <button type="button" disabled={disabled} onClick={() => emit("decline")}>
          {props.declineLabel}
        </button>
      </section>
    );
  },
);

function ApprovalPlaceholder() {
  return (
    <section aria-busy="true" aria-label={LOADING_LABEL}>
      {["60%", "80%", "40%"].map((width) => (
        <div
          key={width}
          style={{ width, height: "1.25em", margin: "0.75em 0", background: "#ddd" }}
        />
      ))}
    </section>
  );
}
