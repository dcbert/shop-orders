import { createApp } from "./app.js";
import { readConfig } from "./config.js";
import { createContext } from "./context.js";
import { startWorker } from "./worker.js";

const ctx = createContext(readConfig());
createApp(ctx).listen(ctx.config.port, "127.0.0.1", () => ctx.log(`shop-orders on http://127.0.0.1:${ctx.config.port}`));
startWorker(ctx);
