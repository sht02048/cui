import { type AnswerStatus, answerStatusSchema } from "@cuikit/core";
import { approvalDefinition } from "@cuikit/registry/approval.schema";

const toneSchema = approvalDefinition.props.shape.tone.unwrap();

export const STATUSES = answerStatusSchema.options;
export const TONES = toneSchema.options;

export interface ApprovalOptions {
  status: AnswerStatus;
  tone: (typeof TONES)[number];
}
