import { A2uiSurface, type ReactComponentImplementation } from "@a2ui/react";
import { MessageProcessor } from "@a2ui/web_core";
import { createCatalog, setStreaming } from "@cuikit/a2ui";
import { approval as approvalBlock } from "@cuikit/registry/approval";
import { useEffect, useState } from "react";

import { CATALOG_ID, SURFACE_ID, toA2uiMessages, toA2uiUpdates } from "./a2ui-messages.ts";
import type { PreviewProps } from "./preview.ts";
import type { SentApproval } from "./scenario.ts";

const { catalog, connect } = createCatalog([approvalBlock], { catalogId: CATALOG_ID });

function openProcessor(approval: SentApproval) {
  const processor = new MessageProcessor<ReactComponentImplementation>([catalog]);
  connect(processor);
  processor.processMessagesWithErrors(toA2uiMessages(approval));
  return processor;
}

export function A2uiPreview({ approval, streaming, onEvent }: PreviewProps) {
  const [processor] = useState(() => openProcessor(approval));
  const surface = processor.getSurface(SURFACE_ID);

  useEffect(() => {
    processor.processMessagesWithErrors(toA2uiUpdates(approval));
  }, [processor, approval]);

  useEffect(() => {
    if (surface !== undefined) {
      setStreaming(surface, streaming);
    }
  }, [surface, streaming]);

  useEffect(() => {
    const subscription = processor.model.onAction.subscribe(({ name }) => onEvent(name));
    return () => subscription.unsubscribe();
  }, [processor, onEvent]);

  return surface === undefined ? null : <A2uiSurface surface={surface} />;
}
