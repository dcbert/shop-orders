// npm run pay-again -- <order>   One more payment attempt for a failed order. See docs/runbook.md before you use it.
import { readConfig } from "../src/config.js";
import { createContext } from "../src/context.js";
import { findOrder } from "../src/orders.js";
import { takePayment } from "../src/payments.js";

const ctx = createContext(readConfig());
const order = findOrder(ctx, Number(process.argv[2]));
if (order?.status !== "payment_failed") {
  console.error(order ? `order ${order.id} is ${order.status}, not payment_failed` : "no such order");
  process.exitCode = 1;
} else {
  console.log(`order ${order.id} is now ${(await takePayment(ctx, order)).status}`);
}
