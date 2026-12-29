import { expect, type Page, test } from "@playwright/test";

import { measureSpareHeight, openWithoutScripts, sumLayoutShifts, WIDTHS } from "./layout-shift.ts";

const RENDERERS = ["A2UI", "json-render"] as const;

const choose = (page: Page, control: string, option: string) =>
  page
    .getByRole("radiogroup", { name: control, exact: true })
    .getByRole("radio", { name: option, exact: true })
    .check();

const block = (page: Page) => page.locator('[data-cui-slot="connect"]');
const sentActions = (page: Page) => page.getByRole("list", { name: "Sent actions" });

test.beforeEach(async ({ page }) => {
  await page.goto("/blocks/connect/");
  await expect(block(page)).toBeVisible();
});

for (const renderer of RENDERERS) {
  test(`offers to try again after a failure in ${renderer}`, async ({ page }) => {
    await choose(page, "renderer", renderer);
    await choose(page, "status", "failed");

    await expect(block(page).getByRole("button")).toHaveText("Try again");
    await expect(block(page).getByText("You cancelled the sign-in")).toHaveCSS(
      "color",
      "rgb(220, 38, 38)",
    );
  });

  test(`goes from a click to the record in ${renderer}`, async ({ page }) => {
    await page.clock.install();
    await choose(page, "renderer", renderer);

    await block(page).getByRole("button", { name: "Connect", exact: true }).click();

    await expect(block(page).getByRole("button", { name: "Connecting" })).toBeDisabled();
    await expect(sentActions(page).getByRole("listitem")).toHaveText([
      `connect through ${renderer}`,
    ]);

    await page.clock.runFor(5000);

    await expect(block(page).getByRole("heading")).toHaveText("GitHub · acme");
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

test("starts over with another service", async ({ page }) => {
  await choose(page, "status", "connected");

  await choose(page, "service", "Slack");

  await expect(block(page).getByRole("heading")).toHaveText("Connect Slack");
  await expect(block(page).locator('[data-cui-slot="connect-icon"]')).toHaveText("S");
  await expect(block(page).getByRole("button", { name: "Connect" })).toBeEnabled();
});

test("does not connect after the visitor picks another status", async ({ page }) => {
  await page.clock.install();
  await block(page).getByRole("button", { name: "Connect", exact: true }).click();
  await choose(page, "status", "failed");

  await page.clock.runFor(5000);

  await expect(block(page).getByRole("button")).toHaveText("Try again");
});

test("unfolds the permissions with the keyboard", async ({ page }) => {
  const permission = block(page).getByText("Read repositories");
  await expect(permission).toBeHidden();

  await block(page).getByText("3 permissions · You sign in on GitHub").focus();
  await page.keyboard.press("Enter");

  await expect(permission).toBeVisible();
});

test("keeps the button smaller than those of an approval and the same width", async ({ page }) => {
  const button = block(page).getByRole("button");
  const ready = await button.boundingBox();

  await choose(page, "status", "connecting");
  const connecting = await button.boundingBox();

  expect(ready?.height).toBe(36);
  expect(connecting?.width).toBe(ready?.width);
});

test("stops the spinner for a visitor who wants less motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await choose(page, "status", "connecting");
  const spinner = block(page).locator('[data-cui-slot="connect-spinner"]');
  await expect(spinner).toHaveCSS("animation-name", "cui-connect-spin");

  await page.emulateMedia({ reducedMotion: "reduce" });

  await expect(spinner).toHaveCSS("animation-name", "none");
});

test("cuts a long reason with an ellipsis on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  const reason = block(page).locator('[data-cui-slot="connect-reason"]');

  expect(await reason.evaluate((line) => line.scrollWidth > line.clientWidth)).toBe(true);
  await expect(reason).toHaveCSS("text-overflow", "ellipsis");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

for (const width of WIDTHS) {
  test(`keeps the page still while the card loads at ${width}px`, async ({ page }) => {
    const releaseScripts = await openWithoutScripts(page, "/blocks/connect/", width);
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
