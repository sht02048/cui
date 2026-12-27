import type { UIElement } from "@json-render/core";
import { useActions } from "@json-render/react";

import { COMPONENT_EVENT_ACTION } from "./component-event.js";
import { useParamResolver } from "./param-resolver.js";

export function bindsValue(on: UIElement["on"], event: string): boolean {
  return [on?.[event] ?? []]
    .flat()
    .some(({ action, params }) => action === COMPONENT_EVENT_ACTION && "value" in (params ?? {}));
}

function replaceValue(params: Record<string, unknown>, value: unknown) {
  const { value: _boundValue, ...rest } = params;
  return value === undefined ? rest : { ...rest, value };
}

export function useEmitWithValue(on: UIElement["on"]) {
  const { execute } = useActions();
  const resolveParam = useParamResolver();

  return async (event: string, value: unknown): Promise<void> => {
    for (const binding of [on?.[event] ?? []].flat()) {
      const params = Object.fromEntries(
        Object.entries(binding.params ?? {}).map(([name, param]) => [name, resolveParam(param)]),
      );
      await execute({
        ...binding,
        params: binding.action === COMPONENT_EVENT_ACTION ? replaceValue(params, value) : params,
      });
    }
  };
}
