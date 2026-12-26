import { createRegistry } from "@cuikit/json-render";
import { approval } from "@cuikit/registry/approval";
import { JSONUIProvider, Renderer } from "@json-render/react";
import { useMemo } from "react";

import type { ActionHandler } from "./action-log.js";
import type { ApprovalOptions } from "./examples/approval-options.js";
import { approvalSpec } from "./examples/json-render-spec.js";

export interface JsonRenderExampleProps extends ApprovalOptions {
  onAction: ActionHandler;
}

export function JsonRenderExample({ status, tone, onAction }: JsonRenderExampleProps) {
  const spec = useMemo(() => approvalSpec({ status, tone }), [status, tone]);
  const { registry, handlers } = useMemo(
    () =>
      createRegistry([approval], {
        onEvent: ({ event, componentId }) =>
          onAction({ renderer: "json-render", event, componentId }),
        onError: (error) => console.error("json-render block error", error),
      }),
    [onAction],
  );

  return (
    <JSONUIProvider registry={registry} handlers={handlers}>
      <Renderer spec={spec} registry={registry} loading={false} />
    </JSONUIProvider>
  );
}
