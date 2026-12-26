import { useId } from "react";
import { z } from "zod";

import { answerStatusSchema } from "./answer-status.js";
import { defineComponent } from "./component-definition.js";

/** Asks the user to approve or decline one action. */
export const approval = defineComponent({
  name: "Approval",
  description:
    "Asks the user to approve or decline one action before the agent takes it. Emits `approve` or `decline`.",
  props: z.object({
    title: z.string().describe("The action that needs approval, as a short question."),
    description: z.string().optional().describe("What happens if the user approves."),
    approveLabel: z.string().default("Approve").describe("Text of the approve button."),
    declineLabel: z.string().default("Decline").describe("Text of the decline button."),
    status: answerStatusSchema,
  }),
  events: ["approve", "decline"],
  bindableProps: ["title", "description"],
  Component: function Approval({ props, emit }) {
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
  },
});
