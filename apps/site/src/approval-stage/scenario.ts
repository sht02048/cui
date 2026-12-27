import { type AnswerStatus, answerStatusSchema, type BlockState } from "@cuikit/core";
import { approvalDefinition } from "@cuikit/registry/approval.schema";
import type { z } from "zod";

export const STATUSES = answerStatusSchema.options;
export const TONES = approvalDefinition.props.shape.tone.unwrap().options;
export const STATES = ["ready", "streaming", "invalid"] as const satisfies readonly BlockState[];

type ApprovalProps = z.input<typeof approvalDefinition.props>;
type Tone = (typeof TONES)[number];

export interface ApprovalOptions {
  status: AnswerStatus;
  tone: Tone;
  state: BlockState;
}

export interface SentApproval extends Omit<ApprovalProps, "title"> {
  title?: string;
}

interface Scenario {
  userMessage: string;
  agentMessage: string;
  props: ApprovalProps;
}

export const SCENARIOS: Record<Tone, Scenario> = {
  default: {
    userMessage: "Ship the pricing page.",
    agentMessage: "The build passed. Deploying needs your OK.",
    props: approvalDefinition.example,
  },
  danger: {
    userMessage: "Now clean up last quarter's reports.",
    agentMessage: "I found 312 files in /reports. Nothing else uses them.",
    props: {
      title: "Delete the folder /reports?",
      description: "312 files are removed. This can't be undone.",
      approveLabel: "Delete",
      declineLabel: "Keep",
      status: "pending",
    },
  },
};

export function toSentApproval({ status, tone, state }: ApprovalOptions): SentApproval {
  const { title, ...rest } = SCENARIOS[tone].props;
  return { ...(state === "ready" ? { title } : {}), ...rest, tone, status };
}

const ANSWERS = new Map<string, AnswerStatus>([
  ["approve", "answered"],
  ["decline", "declined"],
]);

export const findAnswer = (event: string) => ANSWERS.get(event);
