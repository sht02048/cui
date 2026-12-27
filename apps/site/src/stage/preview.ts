import type { ProcessableMessage } from "@a2ui/web_core";
import type { Block } from "@cuikit/core";
import type { Spec } from "@json-render/core";

export interface BlockMessage {
  a2uiUpdates: ProcessableMessage[];
  jsonRenderSpec: Spec;
}

export interface PreviewProps {
  block: Block;
  message: BlockMessage;
  streaming: boolean;
  onEvent: (event: string, value: unknown) => void;
}
