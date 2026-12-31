import { openDatabase } from "./db.js";
import { createProviderClient } from "./provider-client.js";

// What every part of the service needs. The tests give their own clock.
export function createContext(config, { clock = () => new Date(), log = console.log } = {}) {
  return {
    config,
    clock,
    log,
    db: openDatabase(config.database),
    provider: createProviderClient({ url: config.providerUrl, timeoutMs: config.providerTimeoutMs }),
  };
}
