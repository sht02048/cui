import { expect, type Page, test } from "@playwright/test";

const ADD_COMMAND = "npx @cuikit/cli add approval";
const BUILD_COMMANDS = [
  "git clone https://github.com/sht02048/cui.git",
  "cd cui",
  "pnpm install",
  'pnpm --filter "./packages/*" run build',
  "pnpm --filter @cuikit/core --filter @cuikit/a2ui --filter @cuikit/json-render pack --pack-destination ../cui-packages",
].join("\n");

const codeBlock = (page: Page, text: string) =>
  page.locator(".code-block").filter({ hasText: text });
const copyButton = (page: Page, text: string) =>
  codeBlock(page, text).getByRole("button", { name: "Copy Terminal" });
const selectedTabs = (page: Page) => page.getByRole("tab", { selected: true });

test("copies the code without its colors and returns to the copy icon", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.clock.install();
  await page.goto("/install/");
  const button = copyButton(page, "git clone");
  const status = codeBlock(page, "git clone").locator("[aria-live]");

  await page.clock.pauseAt(Date.now() + 60_000);
  await button.click();

  await expect(button).toHaveAttribute("data-outcome", "copied");
  await expect(status).toHaveText("Copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(BUILD_COMMANDS);

  await page.clock.runFor(1_900);
  await expect(button).toHaveAttribute("data-outcome", "copied");
  await page.clock.runFor(200);
  await expect(button).toHaveAttribute("data-outcome", "idle");
  await expect(status).toBeEmpty();
});

test("says so when the code cannot be copied", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error("denied"));
  });
  await page.goto("/install/");
  const button = copyButton(page, ADD_COMMAND);

  await button.click();

  await expect(button).toHaveAttribute("data-outcome", "failed");
  await expect(codeBlock(page, ADD_COMMAND).locator("[aria-live]")).toHaveText("Can't copy");
});

test("changes every tab group at once and remembers the choice", async ({ page }) => {
  await page.goto("/install/");
  await expect(selectedTabs(page)).toHaveText(["npm", "npm"]);

  await page.getByRole("tab", { name: "pnpm", exact: true }).first().click();

  await expect(selectedTabs(page)).toHaveText(["pnpm", "pnpm"]);
  await expect(page.getByText("pnpm dlx @cuikit/cli add approval")).toBeVisible();
  await expect(page.getByText(ADD_COMMAND, { exact: true })).toBeHidden();

  await page.reload();

  await expect(selectedTabs(page)).toHaveText(["pnpm", "pnpm"]);
  await expect(page.getByRole("tabpanel")).toHaveCount(2);
});

test("moves between the tabs with the arrow keys", async ({ page }) => {
  await page.goto("/install/");
  const group = page.getByRole("tablist").first();
  const tab = (name: string) => group.getByRole("tab", { name, exact: true });
  await tab("npm").focus();

  await page.keyboard.press("ArrowRight");
  await expect(tab("pnpm")).toBeFocused();
  await expect(selectedTabs(page)).toHaveText(["pnpm", "pnpm"]);

  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(tab("bun")).toBeFocused();
  await expect(selectedTabs(page)).toHaveText(["bun", "bun"]);
});

test("ignores a stored package manager that it does not know", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("cui-package-manager", "unknown"));
  await page.goto("/install/");

  await expect(selectedTabs(page)).toHaveText(["npm", "npm"]);
});

test("does not scroll sideways on a phone and fades only the blocks with a long line", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/install/");
  await expect(codeBlock(page, "git clone").locator("pre")).toHaveAttribute("data-fade");

  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  const blocks = await page.locator(".code-block pre:visible").evaluateAll((codes) =>
    codes.map((code) => ({
      long: code.scrollWidth > code.clientWidth,
      faded: getComputedStyle(code).maskImage !== "none",
    })),
  );
  expect(blocks.filter(({ long, faded }) => long !== faded)).toEqual([]);
  expect(new Set(blocks.map(({ long }) => long))).toEqual(new Set([true, false]));
});

test("removes the fade at the end of a long line", async ({ page }) => {
  await page.goto("/install/");
  const code = codeBlock(page, "git clone").locator("pre");
  await expect(code).toHaveAttribute("data-fade");

  await code.evaluate((element) => element.scrollTo({ left: element.scrollWidth }));

  await expect(code).not.toHaveAttribute("data-fade");
});
