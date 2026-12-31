// The API of the payment provider: docs/payment-provider.md
export function createProviderClient({ url, timeoutMs }) {
  return {
    async createPayment({ amountCents, cardToken, reference, idempotencyKey }) {
      let status, body;
      try {
        const response = await fetch(`${url}/v1/payments`, {
          method: "POST",
          headers: { "content-type": "application/json", "idempotency-key": idempotencyKey },
          body: JSON.stringify({ amount: amountCents, currency: "EUR", card_token: cardToken, reference }),
          signal: AbortSignal.timeout(timeoutMs),
        });
        status = response.status;
        body = await response.json();
      } catch (error) {
        return { outcome: "error", code: error.name === "TimeoutError" ? "timeout" : "connection" };
      }
      if (status === 201) return { outcome: "succeeded", paymentId: body.id };
      if (status === 402) return { outcome: "declined", code: body.code, paymentId: body.id };
      return { outcome: "error", code: body.code ?? `http_${status}` };
    },
  };
}
