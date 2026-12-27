import { approvalDefinition } from "@cuikit/registry/approval.schema";

import { toBlockUpdates } from "../stage/a2ui-messages.ts";
import { toBlockSpec } from "../stage/json-render-spec.ts";
import type { BlockMessage } from "../stage/preview.ts";
import type { SentApproval } from "./scenario.ts";

export function toApprovalMessage(approval: SentApproval): BlockMessage {
  const { title, ...props } = approval;
  const { name, events } = approvalDefinition;
  return {
    a2uiUpdates: toBlockUpdates({
      component: name,
      props,
      boundProp: "title",
      boundValue: title,
    }),
    jsonRenderSpec: toBlockSpec({ key: "approval", type: name, props: approval, events }),
  };
}
