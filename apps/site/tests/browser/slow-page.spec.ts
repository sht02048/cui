import { once } from "node:events";
import { createServer, type Server } from "node:http";
import { setTimeout as wait } from "node:timers/promises";

import { expect, test } from "@playwright/test";

import {
  recordLayoutShifts,
  sumLayoutShifts,
  TALL_ENOUGH_FOR_EVERY_PAGE,
  WIDTHS,
} from "./layout-shift.ts";

const CHUNK_SIZE = 1500;
const CHUNK_DELAY = 20;

const PAGES = [
  { path: "/", cards: 5 },
  { path: "/blocks/approval/", cards: 1 },
  { path: "/blocks/artifact/", cards: 1 },
  { path: "/blocks/connect/", cards: 1 },
  { path: "/blocks/draft/", cards: 1 },
];

const createSlowServer = (origin: string) =>
  createServer(async (request, response) => {
    const source = await fetch(new URL(request.url ?? "/", origin));
    const type = source.headers.get("content-type") ?? "text/plain";
    const body = Buffer.from(await source.arrayBuffer());
    response.writeHead(source.status, { "content-type": type });
    if (type.startsWith("text/html")) {
      for (let start = 0; start < body.length; start += CHUNK_SIZE) {
        response.write(body.subarray(start, start + CHUNK_SIZE));
        await wait(CHUNK_DELAY);
      }
      response.end();
    } else {
      response.end(body);
    }
  });

function readPort(server: Server) {
  const address = server.address();
  if (address === null || typeof address === "string") {
    throw new Error("The slow server has no port.");
  }
  return address.port;
}

for (const { path, cards } of PAGES) {
  for (const width of WIDTHS) {
    test(`keeps ${path} still at ${width}px while its HTML arrives slowly`, async ({
      page,
      baseURL,
    }) => {
      const server = createSlowServer(baseURL ?? "").listen(0);
      await once(server, "listening");
      await page.setViewportSize({ width, height: TALL_ENOUGH_FOR_EVERY_PAGE });
      await recordLayoutShifts(page);

      await page.goto(`http://localhost:${readPort(server)}${path}`);
      await expect(page.locator('[data-cui-state="ready"]')).toHaveCount(cards);

      expect(await sumLayoutShifts(page)).toBe(0);
      server.closeAllConnections();
      server.close();
    });
  }
}
