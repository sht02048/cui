import { expect, type Locator, type Page, test } from "@playwright/test";

import { measureSpareHeight, openWithoutScripts, sumLayoutShifts, WIDTHS } from "./layout-shift.ts";

const RENDERERS = ["A2UI", "json-render"] as const;

const choose = (page: Page, control: string, option: string) =>
  page
    .getByRole("radiogroup", { name: control, exact: true })
    .getByRole("radio", { name: option, exact: true })
    .check();

const block = (page: Page) => page.locator('[data-cui-slot="draft"]');
const field = (page: Page, name: string) => block(page).getByRole("textbox", { name });
const lineOf = (page: Page, name: string) =>
  block(page)
    .locator('[data-cui-slot="draft-line"]')
    .filter({ has: page.getByLabel(name) });
const readStyle = (element: Locator, property: string) =>
  element.evaluate((node, name) => getComputedStyle(node).getPropertyValue(name), property);
const sentActions = (page: Page) => page.getByRole("list", { name: "Sent actions" });

test.beforeEach(async ({ page }) => {
  await page.goto("/blocks/draft/");
  await expect(block(page)).toBeVisible();
});

for (const renderer of RENDERERS) {
  test(`logs the edited text and leaves a record in ${renderer}`, async ({ page }) => {
    await choose(page, "renderer", renderer);

    await field(page, "Subject").fill("Launch notes");
    await expect(block(page).getByText("Edited")).toBeVisible();
    await block(page).getByRole("button", { name: "Send" }).click();

    const action = sentActions(page).getByRole("listitem");
    await expect(action).toContainText(`send through ${renderer}`);
    await expect(action).toContainText('"subject": "Launch notes"');
    await expect(action).toContainText('"edited": true');
    await expect(block(page)).toHaveText("✓SentLaunch notes· edited");
    await expect(page.getByText("Sent with your edits.")).toBeVisible();

    await choose(page, "status", "pending");
    await expect(field(page, "Subject")).toHaveValue("Re: Launch notes");
  });

  test(`posts a message or leaves it in ${renderer}`, async ({ page }) => {
    await choose(page, "renderer", renderer);
    await choose(page, "kind", "message");
    await expect(field(page, "Channel")).toHaveValue("#launch");
    await expect(field(page, "Subject")).toHaveCount(0);
    await expect(block(page).getByRole("button", { name: "Post" })).toBeEnabled();

    await block(page).getByRole("button", { name: "Not now" }).click();

    await expect(sentActions(page).getByRole("listitem")).toHaveText([
      `dismiss through ${renderer}`,
    ]);
    await expect(block(page)).toHaveText("Not sent#launch");
  });

  test(`draws the placeholder and the invalid line in ${renderer}`, async ({ page }) => {
    await choose(page, "renderer", renderer);

    await choose(page, "state", "streaming");
    await expect(block(page)).toHaveAttribute("aria-busy", "true");

    await choose(page, "state", "invalid");
    await expect(block(page)).toHaveText("This block can't be shown.");
  });
}

test("has text of 16px or more in every field, so that a phone does not zoom in", async ({
  page,
}) => {
  for (const name of ["To", "Subject", "Body"]) {
    const size = await field(page, name).evaluate((input) => getComputedStyle(input).fontSize);

    expect(Number.parseFloat(size)).toBeGreaterThanOrEqual(16);
  }
});

test("shows the whole text of each field on a narrow phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await field(page, "Subject").fill("A subject that is far too long for one line on this phone");
  await field(page, "Body").fill(`${"A long line of text. ".repeat(12)}\n\nThe end\n`);

  for (const name of ["To", "Subject", "Body"]) {
    const hidden = await field(page, name).evaluate((input) => [
      input.scrollHeight - input.clientHeight,
      input.scrollWidth - input.clientWidth,
    ]);

    expect(hidden).toEqual([0, 0]);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test("does not move when Edited appears", async ({ page }) => {
  const title = block(page).getByRole("heading");
  const before = await title.boundingBox();

  await field(page, "To").fill("ana@example.com");
  await expect(block(page).getByRole("button", { name: "Undo" })).toBeVisible();

  expect(await title.boundingBox()).toEqual(before);
});

test("goes through the fields and the buttons with the keyboard", async ({ page }) => {
  await field(page, "To").focus();
  for (const next of [
    field(page, "Subject"),
    field(page, "Body"),
    block(page).getByRole("button", { name: "Not now" }),
    block(page).getByRole("button", { name: "Send" }),
  ]) {
    await page.keyboard.press("Tab");
    await expect(next).toBeFocused();
  }
});

for (const { host, ring, foreground } of [
  { host: "light", ring: "rgb(113, 113, 122)", foreground: "rgb(24, 24, 27)" },
  { host: "dark", ring: "rgb(161, 161, 170)", foreground: "rgb(250, 250, 250)" },
]) {
  test(`marks the line in use with the ring of the ${host} host`, async ({ page }) => {
    await choose(page, "host", host);
    const line = lineOf(page, "Subject");
    const label = block(page).getByText("Subject", { exact: true });
    const [restingLine, restingLabel] = await Promise.all([
      readStyle(line, "border-bottom-color"),
      readStyle(label, "color"),
    ]);
    expect(restingLine).not.toBe(ring);
    expect(restingLabel).not.toBe(foreground);

    await field(page, "Subject").focus();
    await expect(field(page, "Subject")).toHaveCSS("outline-style", "none");
    await expect(line).toHaveCSS("border-bottom-color", ring);
    await expect(label).toHaveCSS("color", foreground);

    await field(page, "To").focus();
    await expect(lineOf(page, "To")).toHaveCSS("border-bottom-color", ring);
    await expect(line).toHaveCSS("border-bottom-color", restingLine);
    await expect(label).toHaveCSS("color", restingLabel);
  });

  test(`marks the left edge of the body in use with the ring of the ${host} host`, async ({
    page,
  }) => {
    await choose(page, "host", host);
    const edge = field(page, "Body").locator("..");
    await expect(edge).not.toHaveCSS("border-left-color", ring);

    await field(page, "Body").focus();
    await expect(field(page, "Body")).toHaveCSS("outline-style", "none");
    await expect(edge).toHaveCSS("border-left", `2px solid ${ring}`);

    await field(page, "To").focus();
    await expect(edge).not.toHaveCSS("border-left-color", ring);
  });
}

test("marks the channel of a message in use like a line of an email", async ({ page }) => {
  await choose(page, "kind", "message");
  await field(page, "Channel").focus();

  await expect(lineOf(page, "Channel")).toHaveCSS("border-bottom-color", "rgb(113, 113, 122)");
});

test("does not move the text of a field when it gets the focus", async ({ page }) => {
  for (const name of ["Subject", "Body"]) {
    const before = await field(page, name).boundingBox();
    await field(page, name).focus();
    await expect(field(page, name)).toBeFocused();

    expect(await field(page, name).boundingBox()).toEqual(before);
  }
});

test("keeps the record on one line and never cuts off that it was edited", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await field(page, "Subject").fill("A subject that is far too long for one line on this phone");
  await block(page).getByRole("button", { name: "Send" }).click();

  const edited = block(page).getByText("· edited");
  await expect(edited).toBeVisible();
  const [record, end] = await Promise.all([block(page).boundingBox(), edited.boundingBox()]);

  expect(record?.height).toBeLessThan(44);
  expect((end?.x ?? 0) + (end?.width ?? 0)).toBeLessThan((record?.x ?? 0) + (record?.width ?? 0));
});

for (const width of WIDTHS) {
  test(`keeps the page still while the card loads at ${width}px`, async ({ page }) => {
    const releaseScripts = await openWithoutScripts(page, "/blocks/draft/", width);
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

test("closes the space of the card after the answer, also after a look at the message", async ({
  page,
}) => {
  const reply = page.getByText("Sent.", { exact: true });
  const measureGap = async () => {
    const [record, answer] = await Promise.all([block(page).boundingBox(), reply.boundingBox()]);
    return (answer?.y ?? Number.POSITIVE_INFINITY) - (record?.y ?? 0) - (record?.height ?? 0);
  };

  await block(page).getByRole("button", { name: "Send" }).click();
  await expect(reply).toBeVisible();
  expect(await measureGap()).toBeLessThan(20);

  await choose(page, "view", "json-render");
  await expect(block(page)).toHaveCount(0);
  await choose(page, "view", "Preview");
  await expect(block(page)).toBeVisible();
  expect(await measureGap()).toBeLessThan(20);
});
