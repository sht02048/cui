import { type Block, type BlockErrorListener, createErrorReporter, readBlock } from "@cuikit/core";
import { BlockView } from "@cuikit/core/react";
import type { ComponentRenderer, ComponentRenderProps } from "@json-render/react";
import { useState } from "react";

import { useElementId } from "./element-id.js";
import { findBindingProblem } from "./event-binding.js";
import { bindsValue, useEmitWithValue } from "./event-value.js";

export function toBlockRenderer(
  block: Block,
  onError: BlockErrorListener | undefined,
): ComponentRenderer {
  const report = createErrorReporter(onError);

  return function BlockRenderer({ element, emit, loading }: ComponentRenderProps) {
    const [instance] = useState(() => ({}));
    const id = useElementId(element.on);
    const emitWithValue = useEmitWithValue(element.on);

    return (
      <BlockView
        block={block}
        reading={readBlock(block, element.props ?? {}, { streaming: loading === true })}
        resetKey={element.props}
        emit={(event, value) => {
          const problem = findBindingProblem(element.on, event);
          if (problem !== undefined) {
            console.error(`${element.type} did not send \`${event}\`: ${problem}`);
            return;
          }
          if (value === undefined && !bindsValue(element.on, event)) {
            emit(event);
            return;
          }
          void emitWithValue(event, value);
        }}
        onInvalid={(issues) => report(instance, { block: block.name, id, issues })}
        onThrow={(issues) => report(instance, { block: block.name, id, issues })}
      />
    );
  };
}
