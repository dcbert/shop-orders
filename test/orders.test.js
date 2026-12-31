import assert from "node:assert/strict";
import { test } from "node:test";
import { startShop } from "./support/shop.js";

test("an order with a good card is paid", async (t) => {
  const shop = await startShop(t);
  const order = await shop.order();
  assert.deepEqual(order, { id: 1, status: "paid", amount_cents: 2450, created_at: "2026-03-02T09:00:00.000Z" });
  assert.equal(shop.provider.payments.length, 1);
  assert.equal(shop.provider.payments[0].amount, 2450);
});

test("a paid order sends one receipt", async (t) => {
  const shop = await startShop(t);
  await shop.order();
  assert.deepEqual(shop.emails(), ["receipt"]);
});

test("an order can be read again", async (t) => {
  const shop = await startShop(t);
  const order = await shop.order();
  assert.deepEqual((await shop.call("GET", `/orders/${order.id}`)).body, order);
});

test("an order keeps the time when it was created", async (t) => {
  const shop = await startShop(t);
  const order = await shop.order();
  shop.pass({ hours: 2 });
  assert.equal((await shop.call("GET", `/orders/${order.id}`)).body.created_at, "2026-03-02T09:00:00.000Z");
});

test("an order that does not exist is a 404", async (t) => {
  const shop = await startShop(t);
  assert.equal((await shop.call("GET", "/orders/99")).status, 404);
});

for (const [name, change] of [
  ["an e-mail", { email: undefined }],
  ["a positive amount", { amount_cents: 0 }],
  ["an amount in whole cents", { amount_cents: 12.5 }],
  ["a card", { card_token: "" }],
]) {
  test(`an order needs ${name}`, async (t) => {
    const shop = await startShop(t);
    const answer = await shop.call("POST", "/orders", { email: "kim@example.com", amount_cents: 2450, card_token: "tok_ok", ...change });
    assert.equal(answer.status, 400);
    assert.equal(shop.provider.payments.length, 0);
  });
}

test("a body that is not JSON is a 400", async (t) => {
  const shop = await startShop(t);
  assert.equal((await shop.call("POST", "/orders", "{")).status, 400);
});
