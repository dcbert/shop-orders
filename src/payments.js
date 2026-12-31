import { randomUUID } from "node:crypto";
import { findOrder, markPaid, markPaymentFailed } from "./orders.js";

// Charges the card of the order once and stores the attempt.
export async function takePayment(ctx, order) {
  const idempotencyKey = randomUUID();
  const { lastInsertRowid: attemptId } = ctx.db
    .prepare("INSERT INTO payment_attempts (order_id, idempotency_key, started_at) VALUES (?, ?, ?)")
    .run(order.id, idempotencyKey, ctx.clock().toISOString());

  const result = await ctx.provider.createPayment({
    amountCents: order.amount_cents,
    cardToken: order.card_token,
    reference: String(order.id),
    idempotencyKey,
  });

  ctx.db
    .prepare("UPDATE payment_attempts SET outcome = ?, code = ?, provider_payment_id = ? WHERE id = ?")
    .run(result.outcome, result.code ?? null, result.paymentId ?? null, attemptId);
  if (result.outcome === "succeeded") markPaid(ctx, order);
  else markPaymentFailed(ctx, order);
  return findOrder(ctx, order.id);
}
