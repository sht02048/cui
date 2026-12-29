import { expect, type Page, test } from "@playwright/test";

import { choose, expectLoading, pick } from "./controls.ts";

const BLOCKS = ["approval", "artifact", "connect", "draft"];
const TEXT_ONLY_IN_JSON_RENDER = "useActions must be used within an ActionProvider";
const JSON_RENDER_SCRIPT = "**/json-render-preview.*.js";

const card = (page: Page) => page.locator("[data-cui-state]");
const stage = (page: Page) => page.getByTestId("stage");

async function open(page: Page, block: string) {
  await page.goto(`/blocks/${block}/`, { waitUntil: "networkidle" });
  await expect(card(page)).toBeVisible();
}

function recordScripts(page: Page) {
  const scripts: Promise<string>[] = [];
  page.on("response", (response) => {
    if (response.request().resourceType() === "script") {
      scripts.push(response.text());
    }
  });
  return () => Promise.all(scripts);
}

async function holdJsonRender(page: Page) {
  const { promise: released, resolve: release } = Promise.withResolvers<void>();
  await page.route(JSON_RENDER_SCRIPT, async (route) => {
    await released;
    await route.continue();
  });
  return release;
}

const watchForEmptyFrames = (page: Page) =>
  page.evaluateHandle(() => {
    const frames = { drawn: 0, empty: 0 };
    const look = () => {
      const height = document.querySelector("[data-cui-state]")?.getBoundingClientRect().height;
      frames[height === undefined || height === 0 ? "empty" : "drawn"] += 1;
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
    return frames;
  });

for (const block of BLOCKS) {
  test(`fetches json-render on the ${block} page only when it is picked`, async ({ page }) => {
    const readScripts = recordScripts(page);
    const findJsonRender = async () =>
      (await readScripts()).filter((script) => script.includes(TEXT_ONLY_IN_JSON_RENDER));
    await open(page, block);
    expect(await readScripts()).not.toHaveLength(0);
    expect(await findJsonRender()).toHaveLength(0);

    await choose(page, "renderer", "json-render");

    expect(await findJsonRender()).toHaveLength(1);
    await expect(card(page)).toHaveAttribute("data-cui-state", "ready");
  });

  test(`keeps the A2UI card of ${block} until json-render arrives`, async ({ page }) => {
    const release = await holdJsonRender(page);
    await open(page, block);
    const inA2ui = await card(page).elementHandle();
    const isA2uiCardShown = () => inA2ui?.evaluate((node) => node.isConnected);
    const before = await stage(page).boundingBox();
    const frames = await watchForEmptyFrames(page);

    await pick(page, "renderer", "json-render");
    await expectLoading(page, true);
    expect(await isA2uiCardShown()).toBe(true);
    await expect(card(page)).toBeVisible();

    release();
    await expectLoading(page, false);
    expect(await isA2uiCardShown()).toBe(false);
    await expect(card(page)).toBeVisible();
    expect((await stage(page).boundingBox())?.height).toBe(before?.height);
    const { drawn, empty } = await frames.jsonValue();
    expect(drawn).toBeGreaterThan(0);
    expect(empty).toBe(0);
  });
}

test("goes back to A2UI at once, before and after json-render arrives", async ({ page }) => {
  const release = await holdJsonRender(page);
  await open(page, "approval");
  const press = () => card(page).getByRole("button", { name: "Deploy" }).click();
  const actions = page.getByRole("list", { name: "Sent actions" }).getByRole("listitem");

  await pick(page, "renderer", "json-render");
  await expectLoading(page, true);
  await choose(page, "renderer", "A2UI");
  await press();
  await expect(actions).toHaveText(["approve through A2UI"]);

  release();
  await choose(page, "status", "pending");
  await choose(page, "renderer", "json-render");
  await choose(page, "renderer", "A2UI");
  await press();
  await expect(actions).toHaveText(["approve through A2UI", "approve through A2UI"]);
});

test("keeps the message until json-render arrives for the preview", async ({ page }) => {
  const release = await holdJsonRender(page);
  await open(page, "approval");
  await choose(page, "view", "json-render");
  await choose(page, "renderer", "json-render");

  await pick(page, "view", "Preview");
  await expectLoading(page, true);
  await expect(page.getByLabel("json-render message")).toBeVisible();

  release();
  await expect(card(page)).toBeVisible();
});

test("says so when json-render does not load, and A2UI still works", async ({ page }) => {
  await page.route(JSON_RENDER_SCRIPT, (route) => route.abort());
  await open(page, "approval");

  await choose(page, "renderer", "json-render");
  await expect(stage(page).getByRole("alert")).toContainText("did not load");

  await choose(page, "renderer", "A2UI");
  await expect(card(page)).toBeVisible();
});
