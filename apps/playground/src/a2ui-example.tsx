import { A2uiSurface, type ReactComponentImplementation } from "@a2ui/react";
import { MessageProcessor } from "@a2ui/web_core";
import { createCatalog } from "@cuikit/a2ui";
import type { AnswerStatus } from "@cuikit/core";
import { approval } from "@cuikit/registry/approval";
import { useEffect, useMemo } from "react";

import type { ActionHandler } from "./action-log.js";
import { CATALOG_ID, openApproval, SURFACE_ID, updateApproval } from "./examples/a2ui-messages.js";

const { catalog } = createCatalog([approval], { catalogId: CATALOG_ID });

function openProcessor() {
  const processor = new MessageProcessor<ReactComponentImplementation>([catalog]);
  processor.processMessages(openApproval);
  return processor;
}

export interface A2uiExampleProps {
  status: AnswerStatus;
  onAction: ActionHandler;
}

export function A2uiExample({ status, onAction }: A2uiExampleProps) {
  const processor = useMemo(() => openProcessor(), []);

  useEffect(() => {
    processor.processMessages([updateApproval(status)]);
  }, [processor, status]);

  useEffect(() => {
    const subscription = processor.model.onAction.subscribe(({ name, sourceComponentId }) => {
      onAction({ renderer: "A2UI", event: name, componentId: sourceComponentId });
    });
    return () => subscription.unsubscribe();
  }, [processor, onAction]);

  const surface = processor.getSurface(SURFACE_ID);
  return surface === undefined ? null : <A2uiSurface surface={surface} />;
}
