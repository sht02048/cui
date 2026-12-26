"use client";

import { implementBlock } from "@cuikit/core";
import { useId } from "react";

import { approvalDefinition } from "./approval.schema.js";

export const approval = implementBlock(approvalDefinition, function Approval({ props, emit }) {
  const titleId = useId();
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
});
