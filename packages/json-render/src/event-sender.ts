import type { UIElement } from "@json-render/core";
import { useActions } from "@json-render/react";

import { BlockValue, COMPONENT_EVENT_ACTION } from "./component-event.js";
import { useParamResolver } from "./param-resolver.js";

export function useEventSender(on: UIElement["on"]) {
  const { execute } = useActions();
  const resolveParam = useParamResolver();

  return async (event: string, value: unknown): Promise<void> => {
    const added = value === undefined ? {} : { value: new BlockValue(value) };
    for (const binding of [on?.[event] ?? []].flat()) {
      const params = Object.fromEntries(
        Object.entries(binding.params ?? {}).map(([name, param]) => [name, resolveParam(param)]),
      );
      await execute({
        ...binding,
        params: binding.action === COMPONENT_EVENT_ACTION ? { ...params, ...added } : params,
      });
    }
  };
}
