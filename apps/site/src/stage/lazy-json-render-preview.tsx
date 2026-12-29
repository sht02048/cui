import { lazy } from "react";

const LoadFailure = () => (
  <p role="alert">The json-render preview did not load. Reload the page to try again.</p>
);

export const LazyJsonRenderPreview = lazy(async () => {
  try {
    const { JsonRenderPreview } = await import("./json-render-preview.tsx");
    return { default: JsonRenderPreview };
  } catch {
    return { default: LoadFailure };
  }
});
