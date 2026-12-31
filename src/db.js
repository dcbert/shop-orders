import { DatabaseSync } from "node:sqlite";

// Each entry runs once, in this order. To change the schema, add an entry at the end.
const migrations = [
  `CREATE TABLE orders (
     id INTEGER PRIMARY KEY,
     email TEXT NOT NULL,
     amount_cents INTEGER NOT NULL,
     card_token TEXT NOT NULL,
     status TEXT NOT NULL DEFAULT 'awaiting_payment',
     created_at TEXT NOT NULL
   );
   CREATE TABLE payment_attempts (
     id INTEGER PRIMARY KEY,
     order_id INTEGER NOT NULL REFERENCES orders (id),
     idempotency_key TEXT NOT NULL UNIQUE,
     outcome TEXT,
     code TEXT,
     provider_payment_id TEXT,
     started_at TEXT NOT NULL
   );
   CREATE TABLE webhook_events (id TEXT PRIMARY KEY, received_at TEXT NOT NULL);
   CREATE TABLE emails (
     id INTEGER PRIMARY KEY,
     order_id INTEGER NOT NULL REFERENCES orders (id),
     recipient TEXT NOT NULL,
     template TEXT NOT NULL,
     created_at TEXT NOT NULL,
     sent_at TEXT
   );
   CREATE TABLE job_runs (name TEXT PRIMARY KEY, started_at TEXT NOT NULL);`,
];

export function openDatabase(file) {
  const db = new DatabaseSync(file);
  db.exec("PRAGMA foreign_keys = ON");
  const { user_version: done } = db.prepare("PRAGMA user_version").get();
  for (let version = done; version < migrations.length; version += 1) {
    db.exec(`BEGIN; ${migrations[version]} PRAGMA user_version = ${version + 1}; COMMIT;`);
  }
  return db;
}
