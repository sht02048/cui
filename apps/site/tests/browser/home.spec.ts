import { expect, type Locator, type Page, test } from "@playwright/test";

import { measureSpareHeight, openWithoutScripts, sumLayoutShifts, WIDTHS } from "./layout-shift.ts";

const INSTALL_COMMAND = "npx @cuikit/cli add approval";
const APPROVAL = '[data-cui-slot="approval"]';

const chat = (page: Page) => page.getByRole("region", { name: "Example chat" });
const chatBlock = (page: Page) => chat(page).locator(APPROVAL);
const cells = (page: Page) => page.getByRole("figure");
const captions = (page: Page) => cells(page).locator("figcaption");
const cell = (page: Page, name: string) =>
  cells(page).filter({ has: page.locator("figcaption").getByText(name, { exact: true }) });

const BLOCKS = [
  { name: "Approval", slot: "approval", surface: "approval", docs: "/blocks/approval/" },
  { name: "Connect", slot: "connect", surface: "connect-card", docs: "/blocks/connect/" },
  { name: "Draft", slot: "draft", surface: "draft", docs: "/blocks/draft/" },
  { name: "Artifact", slot: "artifact", surface: "artifact-card", docs: "/blocks/artifact/" },
];
const liveBlock = (page: Page, name: string, slot: string) =>
  cell(page, name).locator(`[data-cui-slot="${slot}"]`);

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

  test("waits until a page drawn in advance is shown", async ({ page }) => {
    await page.addInitScript(() => {
      let prerendering = true;
      Object.defineProperty(document, "prerendering", { get: () => prerendering });
      document.addEventListener("prerenderingchange", () => (prerendering = false), {
        capture: true,
      });
    });
    await page.reload();
    await expect(page.locator("astro-island[ssr]")).toHaveCount(0);
    await page.clock.runFor(5_000);
    await expect(chat(page).getByText("Ship the pricing page.")).toBeVisible();
    await expect(chat(page).getByText("The build passed.")).toHaveCount(0);

    await page.evaluate(() => document.dispatchEvent(new Event("prerenderingchange")));
    await playUntilVisible(page, waitingBlock(page));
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

  test("has one cell for each block, in order", async ({ page }) => {
    await expect(captions(page)).toHaveText([
      /^Approval\s*Asks before the agent does something that can't be undone\.\s*Docs →$/,
      /^Connect\s*Asks the user to link an account the agent needs\.\s*Docs →$/,
      /^Draft\s*Shows an email or message the agent wrote\. The user edits it in place, then sends\.\s*Docs →$/,
      /^Artifact\s*Hands over files, pages, or pull requests the agent made\.\s*Docs →$/,
    ]);

    for (const { name, slot } of BLOCKS) {
      await expect(liveBlock(page, name, slot)).toHaveCount(1);
    }
    await expect(cell(page, "Artifact").getByText("3 files", { exact: true })).toBeVisible();
  });

  test("links each cell to the page of its block", async ({ page }) => {
    const links = cells(page).getByRole("link", { name: "Docs →" });

    await expect(links).toHaveCount(BLOCKS.length);
    for (const [index, { name, docs }] of BLOCKS.entries()) {
      await expect(links.nth(index)).toHaveAttribute("href", docs);
      await expect(links.nth(index)).toHaveAccessibleDescription(name);
    }
  });

  test("names each cell below its block", async ({ page }) => {
    for (const { name, slot } of BLOCKS) {
      const block = await liveBlock(page, name, slot).boundingBox();
      const caption = await cell(page, name).locator("figcaption").boundingBox();
      expect(caption?.y).toBeGreaterThan(block ? block.y + block.height : Number.POSITIVE_INFINITY);
    }
  });

  test("does not show the A2UI messages", async ({ page }) => {
    await expect(liveBlock(page, "Artifact", "artifact")).toBeVisible();

    await expect(page.getByText("A2UI message")).toHaveCount(0);
    await expect(page.getByText('"component"')).toHaveCount(0);
  });

  test("changes the host of every block at once", async ({ page }) => {
    const section = page.getByRole("region", { name: "Blocks" });
    await expect(section.getByRole("heading", { name: "Blocks", exact: true })).toBeVisible();
    await expect(section.getByText("Four moments where the agent needs the user.")).toBeVisible();
    const hosts = section.getByRole("radiogroup", { name: "host" });
    await expect(hosts.getByRole("radio")).toHaveCount(3);
    await expect(hosts.getByRole("radio", { name: "light" })).toBeChecked();

    for (const [host, color] of [
      ["light", "rgb(244, 244, 245)"],
      ["dark", "rgb(39, 39, 42)"],
      ["brand", "rgb(253, 230, 214)"],
    ] as const) {
      await hosts.getByRole("radio", { name: host }).check();
      for (const { name, surface } of BLOCKS) {
        await expect(liveBlock(page, name, surface)).toHaveCSS("background-color", color);
      }
    }
  });

  test("goes through the hosts, the blocks, and the links with the keyboard", async ({ page }) => {
    await expect(cell(page, "Approval").getByRole("button", { name: "Deploy" })).toBeVisible();
    const host = (name: string) => page.getByRole("radio", { name });
    await host("light").focus();
    await page.keyboard.press("ArrowRight");
    await expect(host("dark")).toBeChecked();

    for (const target of [
      cell(page, "Approval").getByRole("button", { name: "Not now" }),
      cell(page, "Approval").getByRole("button", { name: "Deploy" }),
      cell(page, "Approval").getByRole("link", { name: "Docs →" }),
      cell(page, "Connect").getByRole("button", { name: "Connect" }),
    ]) {
      await page.keyboard.press("Tab");
      await expect(target).toBeFocused();
    }
  });

  test("answers only the block whose button is pressed", async ({ page }) => {
    await cell(page, "Approval").getByRole("button", { name: "Deploy" }).click();

    await expect(cell(page, "Approval").getByText("Approved", { exact: true })).toBeVisible();
    await expect(cell(page, "Draft").getByRole("button", { name: "Send" })).toBeEnabled();
    await expect(cell(page, "Connect").getByRole("button", { name: "Connect" })).toBeEnabled();
  });

  test("connects the account after the sign-in", async ({ page }) => {
    await cell(page, "Connect").getByRole("button", { name: "Connect" }).click();

    await expect(cell(page, "Connect").getByRole("button", { name: "Connecting" })).toBeVisible();
    await expect(cell(page, "Connect").getByText("Connected", { exact: true })).toBeVisible();
    await expect(cell(page, "Approval").getByRole("button", { name: "Deploy" })).toBeEnabled();
  });

  test("sends the draft with the edits of the user", async ({ page }) => {
    await cell(page, "Draft").getByRole("textbox", { name: "Body" }).fill("See you on Friday.");
    await cell(page, "Draft").getByRole("button", { name: "Send" }).click();

    await expect(cell(page, "Draft").getByText("Sent", { exact: true })).toBeVisible();
    await expect(cell(page, "Draft").getByText("· edited")).toBeVisible();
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

test("stacks the hero and the grid and does not scroll sideways on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator(APPROVAL)).toHaveCount(2);

  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  const command = await page.getByText(INSTALL_COMMAND).boundingBox();
  const replay = await chat(page).boundingBox();
  expect(replay?.y).toBeGreaterThan(command?.y ?? Number.POSITIVE_INFINITY);

  let previous = replay;
  for (const { name } of BLOCKS) {
    const box = await cell(page, name).boundingBox();
    expect(box?.y).toBeGreaterThanOrEqual(
      previous ? previous.y + previous.height : Number.POSITIVE_INFINITY,
    );
    previous = box;
  }
  const columns = await cells(page).evaluateAll((figures) =>
    figures.map((figure) => figure.getBoundingClientRect().x),
  );
  expect(new Set(columns).size).toBe(1);
});

test("puts two cells in a row from 64rem", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.goto("/");

  const boxes = await cells(page).evaluateAll((figures) =>
    figures.map((figure) => {
      const { x, y } = figure.getBoundingClientRect();
      return { x, y };
    }),
  );
  const [approval, connect, draft, artifact] = boxes;
  expect(boxes).toHaveLength(4);
  expect([connect?.y, draft?.x, artifact?.x]).toEqual([approval?.y, approval?.x, connect?.x]);
  expect(connect?.x).toBeGreaterThan(approval?.x ?? Number.POSITIVE_INFINITY);
  expect(draft?.y).toBeGreaterThan(approval?.y ?? Number.POSITIVE_INFINITY);
});

test("shortens an answered line that is wider than its cell", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/");

  await cell(page, "Approval").getByRole("button", { name: "Deploy" }).click();
  await expect(cell(page, "Approval").getByText("Approved", { exact: true })).toBeVisible();

  const block = await liveBlock(page, "Approval", "approval").boundingBox();
  expect(block?.width).toBeLessThanOrEqual(320 - 2 * (16 + 1 + 16 + 16));
});

for (const width of WIDTHS) {
  test(`keeps the page still while the cards load at ${width}px`, async ({ page }) => {
    const releaseScripts = await openWithoutScripts(page, "/", width);
    await expect(cells(page)).toHaveCount(BLOCKS.length);
    const readCells = () => Promise.all(BLOCKS.map(({ name }) => cell(page, name).boundingBox()));
    const before = await readCells();

    releaseScripts();
    await expect(chatBlock(page)).toBeVisible();
    for (const { name, slot } of BLOCKS) {
      await expect(liveBlock(page, name, slot)).toBeVisible();
    }

    expect(await readCells()).toEqual(before);
    expect(await sumLayoutShifts(page)).toBe(0);
  });
}

test("reserves the height of each card on a wide screen", async ({ page }) => {
  await page.goto("/");

  for (const { name, slot } of BLOCKS) {
    const spare = await measureSpareHeight(liveBlock(page, name, slot));

    expect(spare, name).toBeGreaterThanOrEqual(0);
    expect(spare, name).toBeLessThan(1);
  }
});
