export const readConfig = (env = process.env) => ({
  port: Number(env.PORT ?? 3000),
  database: env.DATABASE ?? "shop.sqlite",
  providerUrl: env.PROVIDER_URL ?? "http://127.0.0.1:4010",
  providerTimeoutMs: Number(env.PROVIDER_TIMEOUT_MS ?? 5000),
  webhookSecret: env.WEBHOOK_SECRET ?? "local-webhook-secret",
});
