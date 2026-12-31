# Runbook

## A customer writes that the payment did not work

The order is in `payment_failed`.

1. Open the dashboard of the provider and search for the number of the order.
2. The dashboard shows a successful payment: press **Send event again** there. The order becomes `paid`.
3. It shows none: try the payment again with

   ```sh
   npm run pay-again -- <order>
   ```

4. It fails again: ask the customer for another card. They have to make a new order.

## Many orders are in payment_failed

```sh
sqlite3 shop.sqlite "SELECT code, count(*) FROM payment_attempts WHERE outcome <> 'succeeded' GROUP BY code"
```

- Mostly `timeout`, `unavailable` or `internal_error`: look at the status page of the provider. There is nothing to repair on our side.
- Mostly decline codes: nothing is broken. These are the cards of customers.

## "payment for the cancelled order ..." in the log

The money arrived after we cancelled the order. Refund the payment in the dashboard of the provider and write to the customer.

## Webhooks do not arrive

Look for `401` on `/webhooks/payments` in the log of the web server. If you find it, `WEBHOOK_SECRET` is not the one from the dashboard. The provider sends events of the last 3 days again by itself. For older ones use **Send event again**.

## Deploy

1. Run `npm test`.
2. Stop the service, put the new version in place, start it: `npm start`. The database changes itself at the start.

Requests that run at that moment are cut.
