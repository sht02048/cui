import type { Spec } from "@json-render/core";

import type { SentApproval } from "./scenario.ts";

const ELEMENT_KEY = "approval";

const bindEvent = (event: string) => ({
  action: "cuiEvent",
  params: { event, componentId: ELEMENT_KEY },
});

export const toJsonRenderSpec = (props: SentApproval): Spec => ({
  root: ELEMENT_KEY,
  elements: {
    [ELEMENT_KEY]: {
      type: "Approval",
      props: { ...props },
      children: [],
      on: { approve: bindEvent("approve"), decline: bindEvent("decline") },
    },
  },
});
