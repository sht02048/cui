import { answerStatusSchema, defineBlock } from "@cuikit/core";
import { z } from "zod";

export const approvalDefinition = defineBlock({
  name: "Approval",
  guide: {
    does: "Asks the user to approve or decline one action before the agent takes it.",
    useWhen: "The agent is about to take an action that needs the user's consent.",
    avoidWhen: "For a question with more than two answers, use a choice question instead.",
    emits: "`approve` or `decline`.",
  },
  props: z.object({
    title: z.string().describe("The action that needs approval, as a short question."),
    description: z.string().optional().describe("What happens if the user approves."),
    approveLabel: z.string().default("Approve").describe("Text of the approve button."),
    declineLabel: z.string().default("Decline").describe("Text of the decline button."),
    tone: z
      .enum(["default", "danger"])
      .default("default")
      .describe("Use `danger` when the action deletes something or is hard to undo."),
    status: answerStatusSchema,
  }),
  events: ["approve", "decline"],
  bindableProps: ["title", "description"],
  requiredForRender: ["title", "status"],
  example: {
    title: "Deploy to production?",
    description: "This replaces the running version.",
    approveLabel: "Deploy",
    declineLabel: "Not now",
    status: "pending",
  },
});
