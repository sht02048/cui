import type { SurfaceModel } from "@a2ui/web_core";
import { type BlockError, type BlockErrorListener, createErrorReporter } from "@cuikit/core";

export type BlockErrorCode = "VALIDATION_FAILED" | "RENDER_FAILED";

export interface BlockReporter {
  reportRejected(this: void, owner: object, error: BlockError, surfaceId: string): void;
  reportShown(
    this: void,
    surface: SurfaceModel,
    code: BlockErrorCode,
    error: BlockError,
    dataPath: string,
  ): void;
}

export function createBlockReporter(onError: BlockErrorListener | undefined): BlockReporter {
  const report = createErrorReporter(onError);
  return {
    reportRejected(owner, error, surfaceId) {
      report(owner, error, surfaceId);
    },
    reportShown(surface, code, error, dataPath) {
      if (!report(surface, error, dataPath)) {
        return;
      }
      const reasons = error.issues.map(({ path, message }) => `${path || "/"}: ${message}`);
      void surface.dispatchError({
        code,
        message: `${error.block} (${error.id}) cannot be shown: ${reasons.join(", ")}`,
        path: error.issues[0]?.path || "/",
        details: { ...error, dataPath },
      });
    },
  };
}
