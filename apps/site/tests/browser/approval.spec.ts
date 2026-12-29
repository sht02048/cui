import { expect, type Page, test } from "@playwright/test";

import { measureSpareHeight, openWithoutScripts, sumLayoutShifts, WIDTHS } from "./layout-shift.ts";

const RENDERERS = ["A2UI", "json-render"] as const;

const choose = (page: Page, control: string, option: string) =>
  page
    .getByRole("radiogroup", { name: control, exact: true })
    .getByRole("radio", { name: option, exact: true })
    .check();

const block = (page: Page) => page.locator('[data-cui-slot="approval"]');
const sentActions = (page: Page) => page.getByRole("list", { name: "Sent actions" });

const readBlock = (page: Page) =>
  block(page).evaluate((root) => ({
    slots: [root, ...root.querySelectorAll("[data-cui-slot]")].map((part) =>
      part.getAttribute("data-cui-slot"),
    ),
    state: root.getAttribute("data-cui-state"),
    status: root.getAttribute("data-cui-status"),
    tone: root.getAttribute("data-cui-tone"),
  }));

test.beforeEach(async ({ page }) => {
  await page.goto("/blocks/approval/");
  await expect(block(page)).toBeVisible();
});

for (const { status, tone, state } of [
  { status: "pending", tone: "default", state: "ready" },
  { status: "pending", tone: "danger", state: "ready" },
  { status: "answered", tone: "default", state: "ready" },
  { status: "declined", tone: "danger", state: "ready" },
  { status: "expired", tone: "default", state: "ready" },
  { status: "pending", tone: "default", state: "streaming" },
  { status: "pending", tone: "default", state: "invalid" },
]) {
  test(`draws ${status}, ${tone}, ${state} the same in both renderers`, async ({ page }) => {
    await choose(page, "status", status);
    await choose(page, "tone", tone);
    await choose(page, "state", state);
    await expect(block(page)).toHaveAttribute("data-cui-state", state);
    const inA2ui = await readBlock(page);

    await choose(page, "renderer", "json-render");
    await expect(block(page)).toHaveAttribute("data-cui-state", state);

    expect(await readBlock(page)).toEqual(inA2ui);
    expect(inA2ui.status).toBe(state === "ready" ? status : null);
    expect(inA2ui.tone).toBe(state === "ready" ? tone : null);
  });
}

for (const renderer of RENDERERS) {
  for (const { button, event, result } of [
    { button: "Deploy", event: "approve", result: "Approved" },
    { button: "Not now", event: "decline", result: "Declined" },
  ]) {
    test(`logs ${event} from ${renderer} and shows ${result}`, async ({ page }) => {
      await choose(page, "renderer", renderer);

      await block(page).getByRole("button", { name: button }).click();

      await expect(sentActions(page).getByRole("listitem")).toHaveText([
        `${event} through ${renderer}`,
      ]);
      await expect(block(page).getByText(result, { exact: true })).toBeVisible();
      await expect(block(page).getByRole("button")).toHaveCount(0);

      await choose(page, "status", "pending");
      await expect(block(page).getByRole("button", { name: button })).toBeEnabled();
    });
  }

  test(`keeps the live region of ${renderer} when the answer arrives`, async ({ page }) => {
    await choose(page, "renderer", renderer);
    const liveRegion = await block(page).locator("[aria-live]").elementHandle();

    await block(page).getByRole("button", { name: "Deploy" }).click();

    await expect(block(page)).toHaveAttribute("data-cui-status", "answered");
    expect(await liveRegion?.evaluate((element) => element.isConnected)).toBe(true);
  });
}

test("gives the block the colors and corners of each host", async ({ page }) => {
  const readLook = () =>
    block(page).evaluate((root) => {
      const { backgroundColor, borderTopLeftRadius } = getComputedStyle(root);
      return { backgroundColor, borderTopLeftRadius };
    });
  expect(await readLook()).toEqual({
    backgroundColor: "rgb(244, 244, 245)",
    borderTopLeftRadius: "18px",
  });

  await choose(page, "host", "dark");
  expect(await readLook()).toEqual({
    backgroundColor: "rgb(39, 39, 42)",
    borderTopLeftRadius: "18px",
  });

  await choose(page, "host", "brand");
  expect(await readLook()).toEqual({
    backgroundColor: "rgb(253, 230, 214)",
    borderTopLeftRadius: "28px",
  });
});

for (const renderer of RENDERERS) {
  test(`shows the ${renderer} message of the current preview`, async ({ page }) => {
    await choose(page, "tone", "danger");
    await choose(page, "status", "declined");

    await choose(page, "view", renderer);

    const message = page.getByLabel(`${renderer} message`);
    await expect(message).toContainText('"title": "Delete the folder /reports?"');
    await expect(message).toContainText('"tone": "danger"');
    await expect(message).toContainText('"status": "declined"');
  });
}

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const view of ["Preview", ...RENDERERS]) {
    test(`does not scroll sideways with the ${view} view`, async ({ page }) => {
      await choose(page, "view", view);

      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    });
  }

  for (const path of [
    "/",
    "/what-is-cui/",
    "/install/",
    "/theming/",
    "/adapters/a2ui/",
    "/adapters/json-render/",
  ]) {
    test(`does not scroll sideways on ${path}`, async ({ page }) => {
      await page.goto(path);

      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    });
  }

  test("shows the whole danger approval without a scroll area", async ({ page }) => {
    await choose(page, "tone", "danger");

    const stage = page.getByTestId("stage");
    expect(await stage.evaluate((box) => box.scrollHeight - box.clientHeight)).toBe(0);
    await expect(stage.locator(".chat")).toHaveCSS("overflow-y", "visible");
  });

  test("folds the contents above the page", async ({ page }) => {
    const install = page.getByRole("link", { name: "Install" });
    await expect(install).toBeHidden();

    await page.getByText("Contents", { exact: true }).click();
    await install.click();

    await expect(page).toHaveURL("/install/");
  });
});

test("shows the contents beside the page on a desktop", async ({ page }) => {
  await expect(page.getByRole("link", { name: "Install" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Approval" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("marks the current page in the contents by color, without an underline", async ({ page }) => {
  const contents = page.getByRole("navigation", { name: "Contents" });
  const readColor = (name: string) =>
    contents
      .getByRole("link", { name, exact: true })
      .evaluate((link) => getComputedStyle(link).color);
  const current = contents.getByRole("link", { name: "Approval", exact: true });

  await expect(current).toHaveAttribute("aria-current", "page");
  await expect(current).toHaveCSS("text-decoration-line", "none");
  expect(await readColor("Approval")).not.toBe(await readColor("Install"));
});

test("draws the mark in the link color of a high contrast theme", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active", colorScheme: "dark" });
  const mark = page.getByRole("link", { name: "CUI", exact: true });
  const linkColor = await mark.evaluate((link) => getComputedStyle(link).color);

  for (const part of await mark.locator("circle, path").all()) {
    await expect(part).toHaveCSS("fill", linkColor);
  }
  await expect(mark.locator("rect")).toHaveCSS("fill", "rgb(255, 88, 0)");
});

test("draws the mark without a border", async ({ page }) => {
  const mark = page.getByRole("link", { name: "CUI", exact: true });
  const borders = await mark.evaluate((link) =>
    [link, ...link.querySelectorAll("*")].map((part) => getComputedStyle(part).borderTopWidth),
  );

  expect(new Set(borders)).toEqual(new Set(["0px"]));
  await expect(mark.getByText("CUI", { exact: true })).toHaveCSS("border-top-width", "0px");
});

for (const width of WIDTHS) {
  test(`keeps the page still while the card loads at ${width}px`, async ({ page }) => {
    const releaseScripts = await openWithoutScripts(page, "/blocks/approval/", width);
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
