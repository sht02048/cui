import type { AnswerStatus, BlockState } from "@cuikit/core";
import { draftDefinition } from "@cuikit/registry/draft.schema";
import type { z } from "zod";

import { toBlockUpdates } from "../stage/a2ui-messages.ts";
import { toBlockSpec } from "../stage/json-render-spec.ts";
import type { BlockMessage } from "../stage/preview.ts";

export const KINDS = draftDefinition.props.shape.kind.options;
export const STATUSES = draftDefinition.props.shape.status.options;

export const parseSentText = (value: unknown) => draftDefinition.eventValues?.send.parse(value);

type DraftProps = z.input<typeof draftDefinition.props>;
export type SentText = NonNullable<ReturnType<typeof parseSentText>>;

export interface DraftOptions {
  kind: DraftProps["kind"];
  status: AnswerStatus;
  state: BlockState;
  sentText: SentText | undefined;
}

interface Scenario {
  userMessage: string;
  agentMessage: string;
  props: DraftProps;
}

export const SCENARIOS: Record<DraftOptions["kind"], Scenario> = {
  email: {
    userMessage: "When Tomas emails, get a reply ready for me.",
    agentMessage: "Tomas asked for the launch notes yesterday. I wrote a reply.",
    props: {
      kind: "email",
      title: "Send this reply to Tomas?",
      to: "tomas@example.com",
      subject: "Re: Launch notes",
      body: "Hi Tomas,\n\nI put the launch notes into five lines. The full document is at https://example.com/launch-notes.\n\nWe launch on January 12. If anything looks wrong, tell me before Friday.\n\nSam",
      status: "pending",
    },
  },
  message: {
    userMessage: "Tell the team when the launch notes are up.",
    agentMessage: "They are up. I wrote a post for #launch.",
    props: {
      kind: "message",
      title: "Post this to #launch?",
      to: "#launch",
      body: "The launch notes are up. We launch on January 12. If anything looks wrong, tell me before Friday.",
      sendLabel: "Post",
      status: "pending",
    },
  },
};

export function toDraftMessage({ kind, status, state, sentText }: DraftOptions): BlockMessage {
  const { name, events } = draftDefinition;
  const { body, ...props } = { ...SCENARIOS[kind].props, ...sentText, status };
  const sentBody = state === "ready" ? { body } : {};
  return {
    a2uiUpdates: toBlockUpdates({
      component: name,
      props,
      boundProp: "body",
      boundValue: sentBody.body,
    }),
    jsonRenderSpec: toBlockSpec({
      key: "draft",
      type: name,
      props: { ...props, ...sentBody },
      events,
    }),
  };
}
