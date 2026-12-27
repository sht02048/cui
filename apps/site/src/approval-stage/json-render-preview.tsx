import { createRegistry } from "@cuikit/json-render";
import { approval as approvalBlock } from "@cuikit/registry/approval";
import { JSONUIProvider, Renderer } from "@json-render/react";
import { useMemo } from "react";

import { toJsonRenderSpec } from "./json-render-spec.ts";
import type { PreviewProps } from "./preview.ts";

export function JsonRenderPreview({ approval, streaming, onEvent }: PreviewProps) {
  const spec = useMemo(() => toJsonRenderSpec(approval), [approval]);
  const { registry, handlers } = useMemo(
    () => createRegistry([approvalBlock], { onEvent: ({ event }) => onEvent(event) }),
    [onEvent],
  );

  return (
    <JSONUIProvider registry={registry} handlers={handlers}>
      <Renderer spec={spec} registry={registry} loading={streaming} />
    </JSONUIProvider>
  );
}
