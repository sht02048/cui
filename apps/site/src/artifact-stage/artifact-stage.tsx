import { artifact } from "@cuikit/registry/artifact";
import { useMemo, useState } from "react";

import { BlockStage, STATES } from "../stage/block-stage.tsx";
import { ControlRow } from "../stage/segmented-control.tsx";
import {
  type ArtifactOptions,
  EXAMPLES,
  FORMATS,
  toConversation,
  USER_MESSAGE,
} from "./scenario.ts";

export function ArtifactStage() {
  const [format, setFormat] = useState<ArtifactOptions["format"]>("pdf");
  const [example, setExample] = useState<ArtifactOptions["example"]>("one");
  const [state, setState] = useState<ArtifactOptions["state"]>("ready");

  const { agentMessage, message, nextTurn } = useMemo(
    () => toConversation({ format, example, state }),
    [format, example, state],
  );

  return (
    <BlockStage
      block={artifact}
      message={message}
      state={state}
      userMessage={USER_MESSAGE}
      agentMessage={agentMessage}
      nextTurn={nextTurn}
    >
      <ControlRow label="format" options={FORMATS} value={format} onChange={setFormat} />
      <ControlRow label="example" options={EXAMPLES} value={example} onChange={setExample} />
      <ControlRow label="state" options={STATES} value={state} onChange={setState} />
    </BlockStage>
  );
}
