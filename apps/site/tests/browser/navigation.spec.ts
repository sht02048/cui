import { expect, test } from "@playwright/test";

test("fetches the page of a link once the link is visible", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 200 });
  await page.goto("/");
  const fetched = (path: string) => page.locator(`head link[rel="prefetch"][href$="${path}"]`);

  await expect(fetched("/what-is-cui/")).toHaveCount(1);
  await expect(fetched("/blocks/draft/")).toHaveCount(0);

  await page.locator('main a[href="/blocks/draft/"]').first().scrollIntoViewIfNeeded();
  await expect(fetched("/blocks/draft/")).toHaveCount(1);
});
