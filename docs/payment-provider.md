# The payment provider

The part of the provider's API that concerns us. The fake in `fake-provider/` behaves like this page.

## Make a payment

```http
POST /v1/payments
Idempotency-Key: 5b0c6f1e-...

{ "amount": 2450, "currency": "EUR", "card_token": "tok_...", "reference": "17" }
```

`amount` is in cents. `reference` is free text; we send the number of the order. The provider's form in the browser makes the `card_token`. The same token can be used for more than one payment.

| Status | Body | Meaning |
|---|---|---|
| 201 | `{ "id": "pay_...", "status": "succeeded" }` | The money was taken |
| 402 | `{ "id": "pay_...", "status": "declined", "code": "..." }` | The card was refused |
| 409 | `{ "code": "request_in_progress" }` | The first request with this key is still running |
| 422 | `{ "code": "idempotency_key_reused" }` | The key was used for a request with another body |
| 500 | `{ "code": "internal_error" }` | Something broke at the provider. The payment can have been made or not |
| 503 | `{ "code": "unavailable" }` | The provider takes no payments now. No payment was made |

## Decline codes

| Code | Meaning |
|---|---|
| `insufficient_funds` | There is not enough money on the account |
| `bank_unavailable` | The bank of the card did not answer the provider |
| `do_not_honor` | The bank refused and gives no reason |
| `expired_card` | The card has expired |
| `lost_or_stolen` | The card was reported as lost or stolen |
| `suspected_fraud` | The bank thinks that this is fraud |

## Idempotency keys

The provider remembers a key for 24 hours. A request with a known key makes no new payment. It gets the stored answer of the first request, also when that was a decline or an `internal_error`. An answer 503 is not stored.

After 24 hours the key is forgotten. The same key then makes a new payment.

## Time

Most answers come within 2 seconds. With a slow bank it can take up to 60 seconds. When the caller closes the connection, the provider still finishes the payment.

## Look up payments

```http
GET /v1/payments?reference=17
```

Answers `{ "payments": [...] }` with every payment that has this reference: `id`, `status`, `amount`, `created_at`, and `code` after a decline. The status is `processing`, `succeeded` or `declined`.

## Webhooks

The provider sends an event for each finished payment to `POST /webhooks/payments`:

```json
{ "id": "evt_...", "type": "payment.succeeded", "created_at": "...", "payment": { "id": "pay_...", "reference": "17", "status": "succeeded" } }
```

- The types are `payment.succeeded` and `payment.declined`.
- An event normally comes within a minute after the payment, and not before the answer to the request. When the provider has a lot to do, it can take some hours.
- When we do not answer with 200, the provider sends the event again, with longer and longer pauses, for 3 days.
- The same event can arrive more than once. Events can arrive in another order than the payments.
- The header `Provider-Signature` has the HMAC-SHA256 of the body, with our webhook secret, in hex.
