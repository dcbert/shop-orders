import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { createContext } from "../src/context.js";
import { cancelUnpaid } from "../src/jobs/cancel-unpaid.js";
import { runDueJobs } from "../src/worker.js";
import { startShop } from "./support/shop.js";

test("an order that is not paid after 7 days is cancelled", async (t) => {
  const shop = await startShop(t);
  const { id } = await shop.order("tok_expired_card");
  shop.pass({ days: 7, minutes: 1 });
  cancelUnpaid(shop.ctx);
  assert.equal(await shop.status(id), "cancelled");
  assert.deepEqual(shop.emails(), ["payment_failed", "order_cancelled"]);
});

test("an order that is not paid after 6 days is not cancelled", async (t) => {
  const shop = await startShop(t);
  const { id } = await shop.order("tok_expired_card");
  shop.pass({ days: 6 });
  cancelUnpaid(shop.ctx);
  assert.equal(await shop.status(id), "payment_failed");
});

test("a paid order is never cancelled", async (t) => {
  const shop = await startShop(t);
  const { id } = await shop.order();
  shop.pass({ days: 30 });
  cancelUnpaid(shop.ctx);
  assert.equal(await shop.status(id), "paid");
});

test("a job runs again only after its time", async (t) => {
  const shop = await startShop(t);
  let runs = 0;
  const list = [{ name: "count", everyMinutes: 60, run: () => (runs += 1) }];
  await runDueJobs(shop.ctx, list);
  shop.pass({ minutes: 59 });
  await runDueJobs(shop.ctx, list);
  assert.equal(runs, 1);
  shop.pass({ minutes: 1 });
  await runDueJobs(shop.ctx, list);
  assert.equal(runs, 2);
});

test("a job that fails does not stop the next one", async (t) => {
  const shop = await startShop(t);
  let ran = false;
  const list = [
    { name: "broken", everyMinutes: 1, run: () => { throw new Error("no"); } },
    { name: "good", everyMinutes: 1, run: () => { ran = true; } },
  ];
  await runDueJobs(shop.ctx, list);
  assert.equal(ran, true);
  assert.match(shop.logs[0], /job broken failed/);
});

test("a restart does not run a job early", async (t) => {
  const folder = mkdtempSync(join(tmpdir(), "shop-"));
  t.after(() => rmSync(folder, { recursive: true }));
  const shop = await startShop(t, { database: join(folder, "shop.sqlite") });
  let runs = 0;
  const list = [{ name: "count", everyMinutes: 60, run: () => (runs += 1) }];
  await runDueJobs(shop.ctx, list);
  const again = createContext(shop.ctx.config, { clock: shop.ctx.clock });
  await runDueJobs(again, list);
  again.db.close();
  assert.equal(runs, 1);
});
