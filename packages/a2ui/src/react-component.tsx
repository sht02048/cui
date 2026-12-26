import {
  createComponentImplementation,
  type ReactA2uiComponentProps,
  type ReactComponentImplementation,
} from "@a2ui/react";
import { type ComponentApi, copyLoadedDefinition } from "@a2ui/web_core";
import type { ComponentDefinition } from "@cuikit/core";

const ROOT_DATA_PATH = "/";

export function implementComponent(
  definition: ComponentDefinition,
  api: ComponentApi,
): ReactComponentImplementation {
  const isBindable = (propName: PropertyKey | undefined) =>
    definition.bindableProps.some((bindable) => bindable === propName);

  const implementation = createComponentImplementation(
    api,
    ({ props, context }: ReactA2uiComponentProps<Record<string, unknown>>) => {
      const resolved = new Map(
        Object.entries(props).filter(
          ([name, value]) =>
            name in definition.props.shape && (value !== null || !isBindable(name)),
        ),
      );
      const parsed = definition.props.safeParse(Object.fromEntries(resolved));
      if (!parsed.success) {
        const isWaitingForData = parsed.error.issues.every(
          ({ path: [name] }) => isBindable(name) && resolved.get(String(name)) === undefined,
        );
        if (!isWaitingForData) {
          console.warn(`Invalid props for ${definition.name}: ${parsed.error.message}`);
        }
        return null;
      }

      const dataPath = context.dataContext.path;
      const emit = (name: string) => {
        const event = dataPath === ROOT_DATA_PATH ? { name } : { name, context: { dataPath } };
        void context.dispatchAction({ event });
      };
      return <definition.Component props={parsed.data} emit={emit} />;
    },
  );
  copyLoadedDefinition(api, implementation);
  return implementation;
}
