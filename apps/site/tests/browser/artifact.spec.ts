import { expect, type Page, test } from "@playwright/test";

import { measureSpareHeight, openWithoutScripts, sumLayoutShifts, WIDTHS } from "./layout-shift.ts";

const RENDERERS = ["A2UI", "json-render"] as const;

const choose = (page: Page, control: string, option: string) =>
  page
    .getByRole("radiogroup", { name: control, exact: true })
    .getByRole("radio", { name: option, exact: true })
    .check();

const block = (page: Page) => page.locator('[data-cui-slot="artifact"]');
const extension = (page: Page) => page.locator('[data-cui-slot="artifact-extension"]');
const sentActions = (page: Page) => page.getByRole("list", { name: "Sent actions" });

test.beforeEach(async ({ page }) => {
  await page.goto("/blocks/artifact/");
  await expect(block(page)).toBeVisible();
});

for (const renderer of RENDERERS) {
  test(`shows the format and logs what the user presses in ${renderer}`, async ({ page }) => {
    await choose(page, "renderer", renderer);
    await expect(extension(page)).toHaveText("PDF");

    await choose(page, "format", "xlsx");
    await expect(extension(page)).toHaveText("XLSX");

    await block(page).getByRole("button", { name: "Download Q4 pipeline.xlsx" }).click();
    await block(page).getByText("Spreadsheet · 3 sheets · 214 rows").click();

    const actions = sentActions(page).getByRole("listitem");
    await expect(actions).toHaveCount(2);
    await expect(actions.first()).toContainText(`download through ${renderer}`);
    await expect(actions.first()).toContainText('"index": 0');
    await expect(actions.last()).toContainText(`open through ${renderer}`);
  });

  test(`goes through the examples in ${renderer}`, async ({ page }) => {
    await choose(page, "renderer", renderer);

    await choose(page, "example", "many");
    await expect(block(page).getByRole("listitem")).toHaveCount(3);
    await block(page).getByRole("button", { name: "Download all" }).click();
    await expect(sentActions(page).getByRole("listitem")).toHaveText([
      `downloadAll through ${renderer}`,
    ]);

    await choose(page, "example", "new version");
    await expect(block(page)).toHaveCount(2);
    await expect(block(page).first()).toContainText("Updated below");
    await expect(block(page).last()).not.toContainText("Updated below");

    await choose(page, "example", "making");
    await expect(block(page)).toContainText("Making…");
    await expect(block(page).getByRole("button")).toHaveCount(0);
  });

  test(`draws the placeholder and the invalid line in ${renderer}`, async ({ page }) => {
    await choose(page, "renderer", renderer);

    await choose(page, "state", "streaming");
    await expect(block(page)).toHaveAttribute("aria-busy", "true");

    await choose(page, "state", "invalid");
    await expect(block(page)).toHaveText("This block can't be shown.");
  });
}

test("opens from every part of the card except the download button", async ({ page }) => {
  const card = await page.locator('[data-cui-slot="artifact-card"]').boundingBox();
  const { x = 0, y = 0, width = 0, height = 0 } = card ?? {};

  await page.mouse.click(x + 4, y + height / 2);
  await page.mouse.click(x + width - 4, y + height / 2);
  await page.mouse.click(x + width / 2, y + height - 3);

  const actions = sentActions(page).getByRole("listitem");
  await expect(actions).toHaveCount(3);
  await expect(actions.filter({ hasText: "open through A2UI" })).toHaveCount(3);
});

test("goes from the card to its download button with the keyboard", async ({ page }) => {
  const open = block(page).getByRole("button", { name: "Launch notes.pdf", exact: true });
  await open.focus();
  await page.keyboard.press("Tab");
  await expect(
    block(page).getByRole("button", { name: "Download Launch notes.pdf" }),
  ).toBeFocused();

  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Enter");
  await expect(sentActions(page).getByRole("listitem")).toContainText("open through A2UI");
});

test("has a thumbnail for an image and a tile of the same card for the rest", async ({ page }) => {
  const thumbnail = page.locator('[data-cui-slot="artifact-thumbnail"]');
  const tile = page.locator('[data-cui-slot="artifact-tile"]');
  expect(await tile.boundingBox()).toMatchObject({ width: 52, height: 60 });

  await choose(page, "format", "image");

  await expect(tile).toHaveCount(0);
  expect(await thumbnail.boundingBox()).toMatchObject({ width: 64, height: 64 });
  await expect
    .poll(() =>
      thumbnail.evaluate((image) => image instanceof HTMLImageElement && image.naturalWidth),
    )
    .toBeGreaterThan(0);
});

test("colors only the letters of the tile, and lighter in the dark theme", async ({ page }) => {
  await expect(extension(page)).toHaveCSS("color", "rgb(217, 48, 37)");

  await choose(page, "host", "dark");
  await expect(extension(page)).toHaveCSS("color", "rgb(242, 139, 130)");
});

test("keeps a long title on one line on a narrow phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await choose(page, "example", "new version");
  await choose(page, "format", "pr");
  await expect(block(page)).toHaveCount(2);

  for (const card of await page.locator('[data-cui-slot="artifact-card"]').all()) {
    expect((await card.boundingBox())?.height).toBeLessThan(90);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

for (const width of WIDTHS) {
  test(`keeps the page still while the card loads at ${width}px`, async ({ page }) => {
    const releaseScripts = await openWithoutScripts(page, "/blocks/artifact/", width);
    const log = page.getByRole("heading", { name: "Sent actions" });
    await expect(block(page)).toHaveCount(0);
    const before = await log.boundingBox();

    releaseScripts();
    await expect(block(page)).toBeVisible();

    expect(await log.boundingBox()).toEqual(before);
    expect(await sumLayoutShifts(page)).toBe(0);
  });
}

test("reserves the height of the card on a wide screen", async ({ page }) => {
  const spare = await measureSpareHeight(block(page));

  expect(spare).toBeGreaterThanOrEqual(0);
  expect(spare).toBeLessThan(1);
});
