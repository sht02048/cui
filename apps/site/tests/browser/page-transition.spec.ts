import { expect, test, type Page } from "@playwright/test";

const APPROVAL = "/blocks/approval/";
const DRAFT = "/blocks/draft/";

const recordTransition = (page: Page) =>
  page.addInitScript(() => {
    addEventListener("pagereveal", ({ viewTransition }) => {
      const { dataset } = document.documentElement;
      dataset["transition"] = viewTransition === null ? "none" : "running";
      void viewTransition?.ready.then(() => {
        const animations = document.getAnimations().flatMap(({ effect }) => {
          if (!(effect instanceof KeyframeEffect)) return [];
          const part = effect.pseudoElement;
          return part?.startsWith("::view-transition") ? [[part, effect.getTiming().duration]] : [];
        });
        dataset["animations"] = JSON.stringify(Object.fromEntries(animations));
      });
    });
  });

const readAnimations = async (page: Page): Promise<unknown> => {
  const root = page.locator("html");
  await expect(root).toHaveAttribute("data-animations", /./);
  return JSON.parse((await root.getAttribute("data-animations")) ?? "");
};

test.describe("with motion", () => {
  test.use({ reducedMotion: "no-preference" });

  test("fades the page and keeps the contents still between blocks", async ({ page }) => {
    await recordTransition(page);
    await page.goto(APPROVAL);
    await page.locator(`.contents a[href="${DRAFT}"]`).click();
    await page.waitForURL(DRAFT);

    const animations = await readAnimations(page);
    expect(animations).toMatchObject({
      "::view-transition-old(root)": 150,
      "::view-transition-new(root)": 150,
    });
    expect(JSON.stringify(animations)).not.toContain("sidebar");
  });

  test("fades the contents in with the page from the home page", async ({ page }) => {
    await recordTransition(page);
    await page.goto("/");
    await page.locator(`.home-header a[href="${APPROVAL}"]`).click();
    await page.waitForURL(APPROVAL);

    expect(await readAnimations(page)).toMatchObject({
      "::view-transition-new(root)": 150,
      "::view-transition-new(sidebar)": 150,
    });
  });
});

test("changes the page at once with reduced motion", async ({ page }) => {
  await recordTransition(page);
  await page.goto(APPROVAL);
  await page.locator(`.contents a[href="${DRAFT}"]`).click();
  await page.waitForURL(DRAFT);

  await expect(page.locator("html")).toHaveAttribute("data-transition", "none");
});
