import { cancelOrder } from "../orders.js";

const DAYS = 7;

export function cancelUnpaid(ctx) {
  const before = new Date(ctx.clock().getTime() - DAYS * 24 * 60 * 60 * 1000).toISOString();
  const orders = ctx.db.prepare("SELECT * FROM orders WHERE status IN ('awaiting_payment', 'payment_failed') AND created_at < ?").all(before);
  for (const order of orders) cancelOrder(ctx, order);
}
