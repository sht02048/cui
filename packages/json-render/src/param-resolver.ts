import { resolveActionParam } from "@json-render/core";
import { useRepeatScope, useStateStore } from "@json-render/react";

export function useParamResolver(): (param: unknown) => unknown {
  const { getSnapshot } = useStateStore();
  const scope = useRepeatScope();
  return (param) =>
    resolveActionParam(param, {
      stateModel: getSnapshot(),
      ...(scope === null
        ? {}
        : { repeatItem: scope.item, repeatIndex: scope.index, repeatBasePath: scope.basePath }),
    });
}
