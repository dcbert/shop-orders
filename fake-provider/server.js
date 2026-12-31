// npm run fake-provider   The fake on port 4010. It sends its webhooks to the shop on port 3000, one second later.
import { createFakeProvider } from "./index.js";

const provider = createFakeProvider({ slowMs: 8000 });
const shop = process.env.SHOP_URL ?? "http://127.0.0.1:3000";
let sent = 0;
async function sendNew() {
  while (sent < provider.events.length) {
    const event = provider.events[sent];
    const status = await provider.send(event, `${shop}/webhooks/payments`).catch(() => "no answer");
    if (status !== 200) break;
    console.log(`${event.type} for order ${event.payment.reference}`);
    sent += 1;
  }
  setTimeout(sendNew, 1000);
}
sendNew();
provider.server.listen(4010, "127.0.0.1", () => console.log("fake payment provider on http://127.0.0.1:4010"));
