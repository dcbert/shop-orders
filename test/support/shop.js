import { once } from "node:events";
import { createFakeProvider } from "../../fake-provider/index.js";
import { createApp } from "../../src/app.js";
import { createContext } from "../../src/context.js";

const listen = async (server) => {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return `http://127.0.0.1:${server.address().port}`;
};

// A shop with an own database, an own fake provider and a clock that the test moves. Everything ends with the test.
export async function startShop(t, { database = ":memory:" } = {}) {
  let now = Date.parse("2026-03-02T09:00:00Z");
  const clock = () => new Date(now);
  const logs = [];
  const provider = createFakeProvider({ clock, slowMs: 500 });
  const providerUrl = await listen(provider.server);
  const config = { database, providerUrl, providerTimeoutMs: 200, webhookSecret: "local-webhook-secret" };
  const ctx = createContext(config, { clock, log: (line) => logs.push(String(line)) });
  const app = createApp(ctx);
  const url = await listen(app);
  t.after(async () => {
    app.close();
    app.closeAllConnections();
    await provider.idle();
    provider.server.close();
    provider.server.closeAllConnections();
    ctx.db.close();
  });

  const call = async (method, path, body) => {
    const response = await fetch(`${url}${path}`, { method, body: typeof body === "string" ? body : JSON.stringify(body) });
    return { status: response.status, body: await response.json() };
  };
  return {
    ctx,
    provider,
    logs,
    call,
    pass: ({ days = 0, hours = 0, minutes = 0 }) => (now += ((days * 24 + hours) * 60 + minutes) * 60_000),
    order: async (card = "tok_ok") => (await call("POST", "/orders", { email: "kim@example.com", amount_cents: 2450, card_token: card })).body,
    status: async (id) => (await call("GET", `/orders/${id}`)).body.status,
    webhook: (event) => provider.send(event, `${url}/webhooks/payments`),
    emails: () => ctx.db.prepare("SELECT template FROM emails ORDER BY id").all().map((row) => row.template),
    attempts: () => ctx.db.prepare("SELECT * FROM payment_attempts ORDER BY id").all(),
  };
}
