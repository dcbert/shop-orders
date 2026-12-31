import { queueEmail } from "./emails.js";

export function createOrder(ctx, { email, amountCents, cardToken }) {
  const { lastInsertRowid } = ctx.db
    .prepare("INSERT INTO orders (email, amount_cents, card_token, created_at) VALUES (?, ?, ?, ?)")
    .run(email, amountCents, cardToken, ctx.clock().toISOString());
  return findOrder(ctx, lastInsertRowid);
}

export function findOrder(ctx, id) {
  return ctx.db.prepare("SELECT * FROM orders WHERE id = ?").get(id);
}

// Changes the status only when the order is in one of the states `from`. Returns whether it did.
function move(ctx, order, from, to) {
  const marks = from.map(() => "?").join(", ");
  const { changes } = ctx.db.prepare(`UPDATE orders SET status = ? WHERE id = ? AND status IN (${marks})`).run(to, order.id, ...from);
  return changes === 1;
}

export function markPaid(ctx, order) {
  if (move(ctx, order, ["awaiting_payment", "payment_failed"], "paid")) queueEmail(ctx, order, "receipt");
  else if (findOrder(ctx, order.id).status === "cancelled") ctx.log(`payment for the cancelled order ${order.id}`);
}

export function markPaymentFailed(ctx, order) {
  if (move(ctx, order, ["awaiting_payment", "payment_failed"], "payment_failed")) queueEmail(ctx, order, "payment_failed");
}

export function cancelOrder(ctx, order) {
  if (move(ctx, order, ["awaiting_payment", "payment_failed"], "cancelled")) queueEmail(ctx, order, "order_cancelled");
}
