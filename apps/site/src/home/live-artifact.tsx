import { artifact } from "@cuikit/registry/artifact";

import { toConversation } from "../artifact-stage/scenario.ts";
import { A2uiPreview } from "../stage/a2ui-preview.tsx";

const { message } = toConversation({ format: "pdf", example: "many", state: "ready" });

const ignoreEvent = () => {};

export function LiveArtifact() {
  return <A2uiPreview block={artifact} message={message} streaming={false} onEvent={ignoreEvent} />;
}
