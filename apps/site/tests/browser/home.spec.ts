import { expect, type Locator, type Page, test } from "@playwright/test";

const INSTALL_COMMAND = "npx @cuikit/cli add approval";
const APPROVAL = '[data-cui-slot="approval"]';

const chat = (page: Page) => page.getByRole("region", { name: "Example chat" });
const chatBlock = (page: Page) => chat(page).locator(APPROVAL);
const cells = (page: Page) => page.getByRole("figure");
const cell = (page: Page, label: string) =>
  cells(page).filter({ has: page.getByText(label, { exact: true }) });

test.describe("the chat replay", () => {
  test.use({ reducedMotion: "no-preference" });

  const playUntilVisible = (page: Page, target: Locator) =>
    expect
      .poll(
        async () => {
          await page.clock.runFor(100);
          return target.isVisible();
        },
        { intervals: [50] },
      )
      .toBe(true);

  const placeholder = (page: Page) => chat(page).locator('[data-cui-state="streaming"]');
  const waitingBlock = (page: Page) =>
    chat(page).locator('[data-cui-state="ready"][data-cui-status="pending"]');

  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1_000);
    await page.goto("/");
  });

  test("shows the messages, then the placeholder, then the waiting block", async ({ page }) => {
    await expect(chat(page).getByText("Ship the pricing page.")).toBeVisible();
    await expect(chat(page).getByText("The build passed.")).toHaveCount(0);

    await playUntilVisible(page, chat(page).getByText("The build passed."));
    await expect(chatBlock(page)).toHaveCount(0);

    await playUntilVisible(page, placeholder(page));
    await playUntilVisible(page, waitingBlock(page));
    await expect(chatBlock(page).getByRole("button")).toHaveText(["Not now", "Deploy"]);
  });

  for (const { button, result, reply } of [
    { button: "Deploy", result: "Approved", reply: "Deploying. I'll tell you when it's live." },
    { button: "Not now", result: "Declined", reply: "OK, I won't deploy." },
  ]) {
    test(`answers ${button} with ${result} and a reply, then starts over`, async ({ page }) => {
      await playUntilVisible(page, waitingBlock(page));

      await chatBlock(page).getByRole("button", { name: button }).click();
      await expect(chatBlock(page).getByText(result, { exact: true })).toBeVisible();
      await expect(chatBlock(page).getByRole("button")).toHaveCount(0);
      await playUntilVisible(page, chat(page).getByText(reply));

      await chat(page).getByRole("button", { name: "replay" }).click();
      await expect(chatBlock(page)).toHaveCount(0);
      await expect(chat(page).getByText(reply)).toHaveCount(0);
      await expect(chat(page)).toBeFocused();

      await playUntilVisible(page, placeholder(page));
      await playUntilVisible(page, waitingBlock(page));
    });
  }
});

test("shows the waiting block at once with reduced motion", async ({ page }) => {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1_000);
  await page.goto("/");

  await expect(chatBlock(page)).toHaveAttribute("data-cui-state", "ready");
  await expect(chatBlock(page)).toHaveAttribute("data-cui-status", "pending");
  await expect(chatBlock(page).getByRole("button", { name: "Deploy" })).toBeVisible();
});

test.describe("the grid", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("has seven cells: six live blocks and the A2UI messages", async ({ page }) => {
    await expect(cells(page).locator("figcaption span")).toHaveText([
      "light host",
      "dark host",
      "brand host",
      "danger",
      "streaming",
      "answered",
      "A2UI message",
    ]);
    await expect(cells(page).locator(APPROVAL)).toHaveCount(6);

    await expect(cell(page, "danger").locator(APPROVAL)).toHaveAttribute("data-cui-tone", "danger");
    await expect(cell(page, "streaming").locator(APPROVAL)).toHaveAttribute("aria-busy", "true");
    await expect(cell(page, "answered").locator(APPROVAL)).toHaveAttribute(
      "data-cui-status",
      "answered",
    );
    await expect(cell(page, "A2UI message")).toContainText('"component": "Approval"');
  });

  test("gives the block another background in each host", async ({ page }) => {
    for (const [label, color] of [
      ["light host", "rgb(244, 244, 245)"],
      ["dark host", "rgb(39, 39, 42)"],
      ["brand host", "rgb(253, 230, 214)"],
    ] as const) {
      await expect(cell(page, label).locator(APPROVAL)).toHaveCSS("background-color", color);
    }
  });

  test("answers only the block whose button is pressed", async ({ page }) => {
    await cell(page, "danger").getByRole("button", { name: "Keep" }).click();
    await cell(page, "dark host").getByRole("button", { name: "Deploy" }).click();

    await expect(cell(page, "danger").getByText("Declined", { exact: true })).toBeVisible();
    await expect(cell(page, "dark host").getByText("Approved", { exact: true })).toBeVisible();
    await expect(cell(page, "light host").getByRole("button", { name: "Deploy" })).toBeEnabled();
  });
});

test("copies the install command", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");

  await page.getByRole("button", { name: "Copy" }).click();

  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(INSTALL_COMMAND);
  await expect(page.getByRole("button", { name: "Copy", exact: true })).toBeVisible();
});

test("says so when the command cannot be copied", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error("denied"));
  });
  await page.goto("/");

  await page.getByRole("button", { name: "Copy" }).click();

  await expect(page.getByRole("button", { name: "Can't copy" })).toBeVisible();
});

test("stacks the hero and does not scroll sideways on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator(APPROVAL)).toHaveCount(7);

  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  const command = await page.getByText(INSTALL_COMMAND).boundingBox();
  const replay = await chat(page).boundingBox();
  expect(replay?.y).toBeGreaterThan(command?.y ?? Number.POSITIVE_INFINITY);
});

test("shortens an answered line that is wider than its cell", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/");

  await cell(page, "danger").getByRole("button", { name: "Delete" }).click();
  await expect(cell(page, "danger").getByText("Approved", { exact: true })).toBeVisible();

  const block = await cell(page, "danger").locator(APPROVAL).boundingBox();
  expect(block?.width).toBeLessThanOrEqual(320 - 2 * (16 + 1 + 16 + 16));
});
