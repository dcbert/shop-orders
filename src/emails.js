// Templates: receipt, payment_failed, order_cancelled. The mail service reads this table and sends what is new.
export function queueEmail(ctx, order, template) {
  ctx.db
    .prepare("INSERT INTO emails (order_id, recipient, template, created_at) VALUES (?, ?, ?, ?)")
    .run(order.id, order.email, template, ctx.clock().toISOString());
}
