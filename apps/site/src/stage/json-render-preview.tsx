import { createRegistry } from "@cuikit/json-render";
import { JSONUIProvider, Renderer } from "@json-render/react";
import { useMemo } from "react";

import type { PreviewProps } from "./preview.ts";

export function JsonRenderPreview({ block, message, streaming, onEvent }: PreviewProps) {
  const { registry, handlers } = useMemo(
    () => createRegistry([block], { onEvent: ({ event, value }) => onEvent(event, value) }),
    [block, onEvent],
  );

  return (
    <JSONUIProvider registry={registry} handlers={handlers}>
      <Renderer spec={message.jsonRenderSpec} registry={registry} loading={streaming} />
    </JSONUIProvider>
  );
}
