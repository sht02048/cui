import { artifact } from "@cuikit/registry/artifact";

import { toConversation } from "../artifact-stage/scenario.ts";
import { A2uiPreview } from "../stage/a2ui-preview.tsx";
import { CardPlace } from "../stage/card-place.tsx";

const { message } = toConversation({ format: "pdf", example: "many", state: "ready" });

const ignoreEvent = () => {};

export function LiveArtifact() {
  return (
    <CardPlace block={artifact} message={message}>
      <A2uiPreview block={artifact} message={message} streaming={false} onEvent={ignoreEvent} />
    </CardPlace>
  );
}
