import type { BlockState } from "@cuikit/core";
import { connectDefinition } from "@cuikit/registry/connect.schema";
import type { z } from "zod";

import { toBlockUpdates } from "../stage/a2ui-messages.ts";
import { toBlockSpec } from "../stage/json-render-spec.ts";
import type { BlockMessage } from "../stage/preview.ts";

export const STATUSES = connectDefinition.props.shape.status.options;
export const SERVICES = ["GitHub", "Google", "Slack", "Notion"] as const;

type ConnectProps = z.input<typeof connectDefinition.props>;

export interface ConnectOptions {
  service: (typeof SERVICES)[number];
  status: ConnectProps["status"];
  state: BlockState;
}

interface Scenario {
  userMessage: string;
  account: string;
  reason: string;
  scopes: string[];
}

export const SCENARIOS: Record<ConnectOptions["service"], Scenario> = {
  GitHub: {
    userMessage: "Open a pull request with the fix.",
    account: "acme",
    reason: connectDefinition.example.reason,
    scopes: connectDefinition.example.scopes,
  },
  Google: {
    userMessage: "Find 30 minutes with Tomas tomorrow.",
    account: "sam@example.com",
    reason: "To book the meeting and send the invite.",
    scopes: [
      "See and edit your calendar",
      "Send email as you, after asking",
      "Read the Drive files you pick",
    ],
  },
  Slack: {
    userMessage: "Keep an eye on #launch.",
    account: "acme.example.com",
    reason: "To follow #launch and sum it up.",
    scopes: ["Read the channels you pick", "Post messages, after asking"],
  },
  Notion: {
    userMessage: "Put the release notes in Notion.",
    account: "Acme",
    reason: "To add the release notes as a page.",
    scopes: ["Read the pages you share", "Create and edit pages"],
  },
};

export const SIGN_IN_TIME = 1400;

const SIGN_IN_ERROR = "You cancelled the sign-in";

export function toConnectMessage({ service, status, state }: ConnectOptions): BlockMessage {
  const { account, reason, scopes } = SCENARIOS[service];
  const { name, events } = connectDefinition;
  const props = {
    service,
    scopes,
    status,
    ...(status === "failed" ? { error: SIGN_IN_ERROR } : {}),
    ...(status === "connected" ? { account } : {}),
  };
  const sentReason = state === "ready" ? { reason } : {};
  return {
    a2uiUpdates: toBlockUpdates({
      component: name,
      props,
      boundProp: "reason",
      boundValue: sentReason.reason,
    }),
    jsonRenderSpec: toBlockSpec({
      key: "connect",
      type: name,
      props: { ...props, ...sentReason },
      events,
    }),
  };
}
