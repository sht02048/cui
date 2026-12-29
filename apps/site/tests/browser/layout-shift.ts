import { expect, type Locator, type Page } from "@playwright/test";

export const WIDTHS = [1440, 390];

export const TALL_ENOUGH_FOR_EVERY_PAGE = 5000;

declare global {
  var layoutShifts: number[];
}

function collectLayoutShifts() {
  globalThis.layoutShifts = [];
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      const afterInput = "hadRecentInput" in entry && entry.hadRecentInput === true;
      if (!afterInput && "value" in entry && typeof entry.value === "number") {
        globalThis.layoutShifts.push(entry.value);
      }
    }
  }).observe({ type: "layout-shift", buffered: true });
}

export const recordLayoutShifts = (page: Page) => page.addInitScript(collectLayoutShifts);

const hasPaintedWholePage = (page: Page) =>
  page.evaluate(
    () =>
      document.readyState !== "loading" &&
      performance.getEntriesByName("first-contentful-paint").length > 0,
  );

export async function openWithoutScripts(page: Page, path: string, width: number) {
  const { promise: released, resolve: releaseScripts } = Promise.withResolvers<void>();
  await page.setViewportSize({ width, height: TALL_ENOUGH_FOR_EVERY_PAGE });
  await recordLayoutShifts(page);
  await page.route("**/*.js", async (route) => {
    await released;
    await route.continue();
  });
  await page.goto(path, { waitUntil: "commit" });
  await expect.poll(() => hasPaintedWholePage(page)).toBe(true);
  return releaseScripts;
}

export const measureSpareHeight = (card: Locator) =>
  card.evaluate((node) => {
    const place = node.closest("[data-first-card]");
    const reserved = place === null ? 0 : Number.parseFloat(getComputedStyle(place).minHeight);
    return reserved - node.getBoundingClientRect().height;
  });

export async function sumLayoutShifts(page: Page) {
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve)));
      }),
  );
  return page.evaluate(() => globalThis.layoutShifts.reduce((sum, value) => sum + value, 0));
}
