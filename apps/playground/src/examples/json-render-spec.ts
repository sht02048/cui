import type { AnswerStatus } from "@cuikit/core";
import type { Spec } from "@json-render/core";

export const approvalSpec = (status: AnswerStatus): Spec => ({
  root: "deploy-approval",
  elements: {
    "deploy-approval": {
      type: "Approval",
      props: {
        title: "Deploy to production?",
        description: "This replaces the running version.",
        approveLabel: "Deploy",
        declineLabel: "Not now",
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
