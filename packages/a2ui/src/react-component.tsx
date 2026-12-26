import {
  createComponentImplementation,
  type ReactA2uiComponentProps,
  type ReactComponentImplementation,
  useSignalValue,
} from "@a2ui/react";
import {
  type ComponentApi,
  type ComponentContext,
  copyLoadedDefinition,
  type SurfaceModel,
} from "@a2ui/web_core";
import { type Block, type BlockIssue, readBlock } from "@cuikit/core";
import { BlockView } from "@cuikit/core/react";

import type { BlockErrorCode, BlockReporter } from "./block-reporter.js";
import { findRejection } from "./rejected-blocks.js";
import { streamingSignal } from "./streaming.js";

const ROOT_DATA_PATH = "/";

interface SurfaceBlockProps {
  block: Block;
  values: Readonly<Record<string, unknown>>;
  context: ComponentContext;
  surface: SurfaceModel;
  reporter: BlockReporter;
}

function keepArrivedValues(block: Block, values: SurfaceBlockProps["values"]) {
  return Object.fromEntries(
    Object.entries(values).filter(
      ([name, value]) =>
        name in block.props.shape && (value !== null || !block.bindableProps.includes(name)),
    ),
  );
}

function SurfaceBlock({ block, values, context, surface, reporter }: SurfaceBlockProps) {
  const streaming = useSignalValue(streamingSignal(surface));
  const { id, properties } = context.componentModel;
  const dataPath = context.dataContext.path;
  const rejection = findRejection(properties);
  const report = (code: BlockErrorCode, issues: readonly BlockIssue[]) =>
    reporter.reportShown(surface, code, { block: block.name, id, issues }, dataPath);

  return (
    <BlockView
      block={block}
      reading={
        rejection === undefined
          ? readBlock(block, keepArrivedValues(block, values), { streaming })
          : { state: "invalid", props: undefined, issues: rejection }
      }
      resetKey={values}
      emit={(name) => {
        const event = dataPath === ROOT_DATA_PATH ? { name } : { name, context: { dataPath } };
        void context.dispatchAction({ event });
      }}
      onInvalid={(issues) => {
        if (rejection === undefined) {
          report("VALIDATION_FAILED", issues);
        }
      }}
      onThrow={(issues) => report("RENDER_FAILED", issues)}
    />
  );
}

export function implementComponent(
  block: Block,
  api: ComponentApi,
  reporter: BlockReporter,
): ReactComponentImplementation {
  const implementation = createComponentImplementation(
    api,
    ({ props, context }: ReactA2uiComponentProps<Record<string, unknown>>) => {
      const surface: SurfaceModel | undefined = context.dataContext.surface;
      return surface === undefined ? null : (
        <SurfaceBlock
          block={block}
          values={props}
          context={context}
          surface={surface}
          reporter={reporter}
        />
      );
    },
  );
  copyLoadedDefinition(api, implementation);
  return implementation;
}
