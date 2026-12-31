import { cancelUnpaid } from "./cancel-unpaid.js";

// The jobs of the service. `run` gets the context and may be async.
export const jobs = [{ name: "cancel-unpaid", everyMinutes: 60, run: cancelUnpaid }];
