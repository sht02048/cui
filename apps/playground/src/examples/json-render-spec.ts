import type { Spec } from "@json-render/core";

import type { ApprovalOptions } from "./approval-options.js";

export const approvalSpec = ({ status, tone }: ApprovalOptions): Spec => ({
  root: "deploy-approval",
  elements: {
    "deploy-approval": {
      type: "Approval",
      props: {
        title: "Deploy to production?",
        description: "This replaces the running version.",
        approveLabel: "Deploy",
        declineLabel: "Not now",
        tone,
        status,
      },
      children: [],
      on: {
        approve: {
          action: "cuiEvent",
          params: { event: "approve", componentId: "deploy-approval" },
        },
        decline: {
          action: "cuiEvent",
          params: { event: "decline", componentId: "deploy-approval" },
        },
      },
    },
  },
});
