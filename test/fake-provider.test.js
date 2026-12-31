import assert from "node:assert/strict";
import { test } from "node:test";
import { startShop } from "./support/shop.js";

const pay = (shop, key, card = "tok_ok", amount = 100) =>
  shop.ctx.provider.createPayment({ amountCents: amount, cardToken: card, reference: "1", idempotencyKey: key });

test("the same key gives the first answer again and makes one payment", async (t) => {
  const shop = await startShop(t);
  const first = await pay(shop, "key-1");
  shop.pass({ hours: 23 });
  assert.deepEqual(await pay(shop, "key-1"), first);
  assert.equal(shop.provider.payments.length, 1);
});

test("the answer that comes again can be a decline", async (t) => {
  const shop = await startShop(t);
  shop.provider.willDo("insufficient_funds", "ok");
  await pay(shop, "key-1");
  assert.equal((await pay(shop, "key-1")).outcome, "declined");
  assert.equal((await pay(shop, "key-2")).outcome, "succeeded");
});

test("a key is free again after 24 hours", async (t) => {
  const shop = await startShop(t);
  await pay(shop, "key-1");
  shop.pass({ hours: 24 });
  await pay(shop, "key-1");
  assert.equal(shop.provider.payments.length, 2);
});

test("a key with another request is refused", async (t) => {
  const shop = await startShop(t);
  await pay(shop, "key-1");
  assert.equal((await pay(shop, "key-1", "tok_ok", 200)).code, "idempotency_key_reused");
});

test("a key whose request still runs is refused", async (t) => {
  const shop = await startShop(t);
  await pay(shop, "key-1", "tok_slow");
  assert.equal((await pay(shop, "key-1", "tok_slow")).code, "request_in_progress");
});

test("payments can be looked up by their reference", async (t) => {
  const shop = await startShop(t);
  await pay(shop, "key-1");
  const url = shop.ctx.config.providerUrl;
  const { payments } = await (await fetch(`${url}/v1/payments?reference=1`)).json();
  assert.deepEqual(payments.map((p) => p.status), ["succeeded"]);
  assert.deepEqual(await (await fetch(`${url}/v1/payments?reference=2`)).json(), { payments: [] });
});
