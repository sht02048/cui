import { z } from "zod";

/** `status` prop shared by every block that asks the user for an answer. */
export const answerStatusSchema = z
  .enum(["pending", "answered", "declined", "expired"])
  .describe("Whether the user can still answer. Only `pending` accepts an answer.");

/** State of a block that asks the user for an answer. */
export type AnswerStatus = z.output<typeof answerStatusSchema>;
