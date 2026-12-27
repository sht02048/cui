import { A2uiSurface, type ReactComponentImplementation } from "@a2ui/react";
import { MessageProcessor } from "@a2ui/web_core";
import { createCatalog, setStreaming } from "@cuikit/a2ui";
import { useEffect, useState } from "react";

import { CATALOG_ID, SURFACE_ID, withSurface } from "./a2ui-messages.ts";
import type { PreviewProps } from "./preview.ts";

function openProcessor({ block, message }: Pick<PreviewProps, "block" | "message">) {
  const { catalog, connect } = createCatalog([block], { catalogId: CATALOG_ID });
  const processor = new MessageProcessor<ReactComponentImplementation>([catalog]);
  connect(processor);
  processor.processMessagesWithErrors(withSurface(message.a2uiUpdates));
  return processor;
}

export function A2uiPreview({ block, message, streaming, onEvent }: PreviewProps) {
  const [processor] = useState(() => openProcessor({ block, message }));
  const surface = processor.getSurface(SURFACE_ID);

  useEffect(() => {
    processor.processMessagesWithErrors(message.a2uiUpdates);
  }, [processor, message]);

  useEffect(() => {
    if (surface !== undefined) {
      setStreaming(surface, streaming);
    }
  }, [surface, streaming]);

  useEffect(() => {
    const subscription = processor.model.onAction.subscribe(({ name, context }) =>
      onEvent(name, context["value"]),
    );
    return () => subscription.unsubscribe();
  }, [processor, onEvent]);

  return surface === undefined ? null : <A2uiSurface surface={surface} />;
}
