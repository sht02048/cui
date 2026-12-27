import { resolveActionParam } from "@json-render/core";
import { useRepeatScope, useStateStore, useVisibility } from "@json-render/react";

export function useParamResolver(): (param: unknown) => unknown {
  const { getSnapshot } = useStateStore();
  const { ctx } = useVisibility();
  const scope = useRepeatScope();
  return (param) =>
    resolveActionParam(param, {
      ...ctx,
      stateModel: getSnapshot(),
      ...(scope === null
        ? {}
        : { repeatItem: scope.item, repeatIndex: scope.index, repeatBasePath: scope.basePath }),
    });
}
