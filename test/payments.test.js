import assert from "node:assert/strict";
import { test } from "node:test";
import { findOrder } from "../src/orders.js";
import { takePayment } from "../src/payments.js";
import { startShop } from "./support/shop.js";

test("a declined card leaves the order in payment_failed and tells the customer", async (t) => {
  const shop = await startShop(t);
  const order = await shop.order("tok_insufficient_funds");
  assert.equal(order.status, "payment_failed");
  assert.deepEqual(shop.emails(), ["payment_failed"]);
  const [attempt] = shop.attempts();
  assert.equal(attempt.outcome, "declined");
  assert.equal(attempt.code, "insufficient_funds");
});

test("a provider that is not available leaves the order in payment_failed", async (t) => {
  const shop = await startShop(t);
  assert.equal((await shop.order("tok_unavailable")).status, "payment_failed");
  assert.equal(shop.attempts()[0].code, "unavailable");
});

test("an answer that takes too long is stored as a timeout", async (t) => {
  const shop = await startShop(t);
  assert.equal((await shop.order("tok_slow")).status, "payment_failed");
  assert.equal(shop.attempts()[0].outcome, "error");
  assert.equal(shop.attempts()[0].code, "timeout");
});

test("each attempt has its own key and is stored", async (t) => {
  const shop = await startShop(t);
  const { id } = await shop.order("tok_insufficient_funds");
  shop.provider.willDo("ok");
  const order = await takePayment(shop.ctx, findOrder(shop.ctx, id));
  assert.equal(order.status, "paid");
  const [first, second] = shop.attempts();
  assert.notEqual(first.idempotency_key, second.idempotency_key);
  assert.equal(second.provider_payment_id, shop.provider.payments[1].id);
  assert.deepEqual(shop.emails(), ["payment_failed", "receipt"]);
});
