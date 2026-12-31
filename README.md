# shop-orders

An example project for [BRT Orchestrator](https://github.com/dcbert/brt-orchestrator). It is not a real shop, and it moves no real money.

Takes the orders of a small online shop and collects the money. One Node.js process, one SQLite file, no packages to install.

```
browser ── POST /orders ──▶ shop-orders ── charge the card ──▶ payment provider
                                 ▲                                    │
                                 └────────── webhook: result ─────────┘
```

## Run it

You need Node.js 24 or later. There is a fake payment provider in this repository, so nothing here moves real money.

```sh
npm run fake-provider     # port 4010
npm start                 # port 3000, in a second terminal
curl -d '{"email":"kim@example.com","amount_cents":2450,"card_token":"tok_ok"}' http://127.0.0.1:3000/orders
```

The card token says what the fake provider does:

| Card token | What happens |
|---|---|
| `tok_ok` | The payment succeeds |
| `tok_insufficient_funds`, `tok_expired_card`, ... | The card is declined with this code |
| `tok_slow` | The payment succeeds, but the answer comes too late for us |
| `tok_unavailable` | The provider answers 503 |

## Test it

```sh
npm test
```

The tests start the service and the fake provider in the same process and move the clock by hand. They need no network.

## Where things are

| Path | What it holds |
|---|---|
| `src/app.js` | The HTTP routes |
| `src/orders.js` | The states of an order |
| `src/payments.js`, `src/provider-client.js` | Taking a payment |
| `src/webhooks.js` | Results that the provider sends later |
| `src/worker.js`, `src/jobs/` | Work that runs by the clock |
| `fake-provider/` | The provider for tests and for your computer |

## Read more

- [Architecture](docs/architecture.md): the states, the tables and why they are so
- [The payment provider](docs/payment-provider.md): the part of its API that we use
- [Runbook](docs/runbook.md): what to do when something goes wrong

## Licence

[Apache License 2.0](LICENSE)
