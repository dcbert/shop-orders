# Architecture

One process serves the HTTP API and runs the jobs. It keeps everything in one SQLite file. We run one instance. A deploy stops it and starts the new version, at any time of the day.

## The states of an order

| Status | Meaning | Next |
|---|---|---|
| `awaiting_payment` | The order is stored, the first payment is not finished | `paid`, `payment_failed`, `cancelled` |
| `paid` | We know of a successful payment | end |
| `payment_failed` | A payment was tried, and we know of no success | `paid`, `cancelled` |
| `cancelled` | Not paid 7 days after the order | end |

`src/orders.js` is the only place that changes a status.

## Taking a payment

`POST /orders` stores the order and calls `takePayment`. The browser waits for the result.

1. `takePayment` writes a row in `payment_attempts`, with a new idempotency key.
2. It sends the request to the provider and waits 5 seconds at most (`PROVIDER_TIMEOUT_MS`).
3. It stores the outcome of the attempt and moves the order.

| Outcome | Meaning |
|---|---|
| `succeeded` | The provider took the money |
| `declined` | The provider refused the card. `code` has the reason |
| `error` | We have no result from the provider. `code` has the reason, such as `timeout` or `unavailable` |
| empty | The request was not finished when the process stopped, or it is still running |

The key belongs to the attempt, so a request that arrives at the provider twice is one payment.

## Webhooks

The provider also sends us every result as a webhook. This is how an order becomes `paid` when the answer to our own request did not arrive. `webhook_events` keeps the ids that we have seen.

## E-mails

We write e-mails into the table `emails`. The mail service, which is another project, sends them.

| Template | When | What it says |
|---|---|---|
| `receipt` | The order becomes `paid` | Thank you, with the amount |
| `payment_failed` | A payment attempt fails | Your payment did not work. Please write to us, we keep your order for 7 days |
| `order_cancelled` | The order is cancelled | We did not get your payment and cancelled the order |

## Jobs

`src/jobs/index.js` lists the jobs. The worker looks once a minute and runs each job whose time has come, one after the other. A job that throws is logged and runs again at its next time.

| Job | Every | What it does |
|---|---|---|
| `cancel-unpaid` | 60 minutes | Cancels orders that are not paid 7 days after they were made |

## The clock

Code reads the time from `ctx.clock()`, never from `new Date()`, so that a test can move it.
