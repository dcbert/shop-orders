import { createHmac, timingSafeEqual } from "node:crypto";
import { findOrder, markPaid, markPaymentFailed } from "./orders.js";

export function isSigned(ctx, body, signature = "") {
  const expected = createHmac("sha256", ctx.config.webhookSecret).update(body).digest("hex");
  return signature.length === expected.length && timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}

export function handleEvent(ctx, event) {
  const { changes } = ctx.db
    .prepare("INSERT OR IGNORE INTO webhook_events (id, received_at) VALUES (?, ?)")
    .run(event.id, ctx.clock().toISOString());
  if (changes === 0) return;

  const order = findOrder(ctx, Number(event.payment.reference));
  if (order === undefined) return;
  if (event.type === "payment.succeeded") markPaid(ctx, order);
  if (event.type === "payment.declined" && order.status === "awaiting_payment") markPaymentFailed(ctx, order);
}
