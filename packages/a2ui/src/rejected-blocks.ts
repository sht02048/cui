import type { ReactCatalogComponent, ReactComponentImplementation } from "@a2ui/react";
import {
  type A2uiErrorPayload,
  type Catalog,
  type ComponentApi,
  ComponentModel,
  type MessageProcessor,
  type Subscription,
  type SurfaceModel,
} from "@a2ui/web_core";
import type { BlockIssue } from "@cuikit/core";

import type { BlockReporter } from "./block-reporter.js";

const REJECTION = /^Validation failed for component '([^']+)' \(([^)]+)\): /;

const standIns = new WeakMap<object, readonly BlockIssue[]>();

export function findRejection(properties: object): readonly BlockIssue[] | undefined {
  return standIns.get(properties);
}

function toIssues({ details, message }: A2uiErrorPayload): readonly BlockIssue[] {
  const entries: readonly unknown[] = Array.isArray(details) ? details : [];
  const issues = entries.flatMap((entry) =>
    typeof entry === "object" &&
    entry !== null &&
    "path" in entry &&
    typeof entry.path === "string" &&
    "message" in entry &&
    typeof entry.message === "string"
      ? [{ path: entry.path === "/" ? "" : entry.path, message: entry.message }]
      : [],
  );
  return issues.length > 0 ? issues : [{ path: "", message }];
}

function findCatalog<T extends ComponentApi>(
  { defaultCatalog, availableCatalogs }: SurfaceModel<T>,
  name: string,
): Catalog<T> | undefined {
  return [defaultCatalog, ...availableCatalogs.values()].find((catalog) =>
    catalog?.components.has(name),
  );
}

function isShownBySurface<T extends ComponentApi>(surface: SurfaceModel<T>, id: string): boolean {
  const { componentsModel, rootId } = surface;
  return (
    id === rootId ||
    [...componentsModel.keys].some((parent) => componentsModel.getChildIds(parent).includes(id))
  );
}

function addStandIn<T extends ComponentApi>(
  surface: SurfaceModel<T>,
  catalog: Catalog<T>,
  { name, id, issues }: { name: string; id: string; issues: readonly BlockIssue[] },
) {
  if (surface.componentsModel.has(id) || !isShownBySurface(surface, id)) {
    return;
  }
  const properties = { rejected: true };
  standIns.set(properties, issues);
  surface.componentsModel.addComponent(new ComponentModel(id, name, properties, catalog));
}

export function connectRejections<T extends ReactCatalogComponent>(
  processor: MessageProcessor<T>,
  components: readonly ReactComponentImplementation[],
  { reportRejected }: BlockReporter,
): Subscription {
  const isBlock = (name: string, entry: ReactCatalogComponent | undefined) =>
    components.some(
      (component) =>
        component.name === name &&
        (entry === undefined || ("render" in entry && entry.render === component.render)),
    );

  return processor.model.onError.subscribe((payload) => {
    const [, name, id] =
      payload.code === "VALIDATION_FAILED" ? (REJECTION.exec(payload.message) ?? []) : [];
    if (name === undefined || id === undefined) {
      return;
    }
    const surfaceId = payload.surfaceId ?? "";
    const surface = processor.getSurface(surfaceId);
    const catalog = surface === undefined ? undefined : findCatalog(surface, name);
    if (!isBlock(name, catalog?.components.get(name))) {
      return;
    }
    const issues = toIssues(payload);
    if (surface !== undefined && catalog !== undefined) {
      addStandIn(surface, catalog, { name, id, issues });
    }
    reportRejected(surface ?? processor, { block: name, id, issues }, surfaceId);
  });
}
