import { A2uiSurface, type ReactComponentImplementation } from "@a2ui/react";
import { MessageProcessor, type ProcessableMessage } from "@a2ui/web_core";
import { createCatalog, setStreaming } from "@cuikit/a2ui";
import { approval } from "@cuikit/registry/approval";
import { useEffect, useMemo } from "react";

import type { ActionHandler } from "./action-log.js";
import type { ApprovalOptions } from "./examples/approval-options.js";
import { CATALOG_ID, openApproval, SURFACE_ID, updateApproval } from "./examples/a2ui-messages.js";

const { catalog, connect } = createCatalog([approval], {
  catalogId: CATALOG_ID,
  onError: (error) => console.error("A2UI block error", error),
});

function openProcessor(messages: readonly ProcessableMessage[]) {
  const processor = new MessageProcessor<ReactComponentImplementation>([catalog]);
  connect(processor);
  processor.processMessagesWithErrors(messages);
  const surface = processor.getSurface(SURFACE_ID);
  if (surface !== undefined) {
    setStreaming(surface, false);
  }
  return processor;
}

export interface A2uiExampleProps extends ApprovalOptions {
  onAction: ActionHandler;
  messages?: readonly ProcessableMessage[];
}

export function A2uiExample({ status, tone, onAction, messages = openApproval }: A2uiExampleProps) {
  const processor = useMemo(() => openProcessor(messages), [messages]);

  useEffect(() => {
    processor.processMessagesWithErrors([updateApproval({ status, tone })]);
  }, [processor, status, tone]);

  useEffect(() => {
    const subscription = processor.model.onAction.subscribe(({ name, sourceComponentId }) => {
      onAction({ renderer: "A2UI", event: name, componentId: sourceComponentId });
    });
    return () => subscription.unsubscribe();
  }, [processor, onAction]);

  const surface = processor.getSurface(SURFACE_ID);
  return surface === undefined ? null : <A2uiSurface surface={surface} />;
}
