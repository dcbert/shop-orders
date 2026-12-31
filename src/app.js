import { createServer } from "node:http";
import { createOrder, findOrder } from "./orders.js";
import { takePayment } from "./payments.js";
import { handleEvent, isSigned } from "./webhooks.js";

const view = (order) => ({ id: order.id, status: order.status, amount_cents: order.amount_cents, created_at: order.created_at });

function problemWith({ email, amount_cents: amount, card_token: token }) {
  if (typeof email !== "string" || !email.includes("@")) return "email is missing";
  if (!Number.isInteger(amount) || amount <= 0) return "amount_cents must be a positive whole number";
  if (typeof token !== "string" || token === "") return "card_token is missing";
}

async function route(ctx, method, path, headers, text) {
  if (method === "POST" && path === "/orders") {
    const input = JSON.parse(text);
    const problem = problemWith(input);
    if (problem) return [400, { error: problem }];
    const order = createOrder(ctx, { email: input.email, amountCents: input.amount_cents, cardToken: input.card_token });
    return [201, view(await takePayment(ctx, order))];
  }
  const id = /^\/orders\/(\d+)$/.exec(path)?.[1];
  if (method === "GET" && id) {
    const order = findOrder(ctx, Number(id));
    return order ? [200, view(order)] : [404, { error: "no such order" }];
  }
  if (method === "POST" && path === "/webhooks/payments") {
    if (!isSigned(ctx, text, headers["provider-signature"])) return [401, { error: "wrong signature" }];
    handleEvent(ctx, JSON.parse(text));
    return [200, {}];
  }
  return [404, { error: "not found" }];
}

export function createApp(ctx) {
  return createServer(async (req, res) => {
    let status, body;
    try {
      const parts = [];
      for await (const part of req) parts.push(part);
      [status, body] = await route(ctx, req.method, req.url, req.headers, Buffer.concat(parts).toString());
    } catch (error) {
      [status, body] = error instanceof SyntaxError ? [400, { error: "the body is not JSON" }] : [500, { error: "internal error" }];
      if (status === 500) ctx.log(error);
    }
    res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
  });
}
