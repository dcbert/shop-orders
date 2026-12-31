import assert from "node:assert/strict";
import { test } from "node:test";
import { cancelOrder, findOrder } from "../src/orders.js";
import { startShop } from "./support/shop.js";

test("an event without a valid signature is refused", async (t) => {
  const shop = await startShop(t);
  assert.equal((await shop.call("POST", "/webhooks/payments", { id: "evt_1" })).status, 401);
});

test("a late success makes a failed order paid", async (t) => {
  const shop = await startShop(t);
  const { id } = await shop.order("tok_slow");
  await shop.provider.idle();
  assert.equal(await shop.webhook(shop.provider.events[0]), 200);
  assert.equal(await shop.status(id), "paid");
  assert.deepEqual(shop.emails(), ["payment_failed", "receipt"]);
});

test("the same event twice sends one receipt", async (t) => {
  const shop = await startShop(t);
  await shop.order("tok_slow");
  await shop.provider.idle();
  const [event] = shop.provider.events;
  assert.equal(await shop.webhook(event), 200);
  assert.equal(await shop.webhook(event), 200);
  assert.deepEqual(shop.emails(), ["payment_failed", "receipt"]);
});

test("a success that the shop knows already changes nothing", async (t) => {
  const shop = await startShop(t);
  await shop.order();
  await shop.webhook(shop.provider.events[0]);
  assert.deepEqual(shop.emails(), ["receipt"]);
});

test("a decline does not change a paid order", async (t) => {
  const shop = await startShop(t);
  const { id } = await shop.order();
  await shop.webhook({ ...shop.provider.events[0], id: "evt_other", type: "payment.declined" });
  assert.equal(await shop.status(id), "paid");
});

test("a payment for a cancelled order is written to the log", async (t) => {
  const shop = await startShop(t);
  const { id } = await shop.order("tok_slow");
  await shop.provider.idle();
  cancelOrder(shop.ctx, findOrder(shop.ctx, id));
  await shop.webhook(shop.provider.events[0]);
  assert.equal(await shop.status(id), "cancelled");
  assert.deepEqual(shop.logs, [`payment for the cancelled order ${id}`]);
});

test("an event for an unknown order is accepted and ignored", async (t) => {
  const shop = await startShop(t);
  await shop.order();
  const [event] = shop.provider.events;
  assert.equal(await shop.webhook({ ...event, id: "evt_other", payment: { ...event.payment, reference: "99" } }), 200);
});
