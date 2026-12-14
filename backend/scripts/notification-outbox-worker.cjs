require("dotenv").config();
process.env.DATABASE_ROLE = "worker";

const path = require("path");
const { assertMigrationsReady } = require("../src/migrate");
const notifications = require("../src/services/notificationOutboxService");
const { createSettingsNotificationAdapter } = require("../src/services/notificationProvider");
const pool = require("../src/db");

const pollIntervalMs = Math.max(1000, Number(process.env.NOTIFICATION_POLL_INTERVAL_MS || 5000));
const batchSize = Math.max(1, Math.min(100, Number(process.env.NOTIFICATION_BATCH_SIZE || 20)));
let stopping = false;

function loadAdapter() {
  const configuredPath = process.env.NOTIFICATION_ADAPTER_MODULE;
  if (!configuredPath) return createSettingsNotificationAdapter();
  const adapterPath = path.isAbsolute(configuredPath)
    ? configuredPath
    : path.resolve(process.cwd(), configuredPath);
  const loaded = require(adapterPath);
  const adapter = loaded.default || loaded;
  if (typeof adapter.sendEmail !== "function" && typeof adapter.sendSms !== "function") {
    throw new Error("Notification adapter must export sendEmail and/or sendSms");
  }
  return adapter;
}

async function run() {
  const adapter = loadAdapter();
  await pool.assertRestrictedDatabaseRole();
  await assertMigrationsReady();
  console.log(JSON.stringify({ event: "worker_health", worker: "notification-outbox", status: "ready", pid: process.pid, poll_interval_ms: pollIntervalMs }));

  while (!stopping) {
    try {
      await pool.runWithSystemContext("notification-outbox-worker", async () => {
        const summary = await notifications.runNotificationOutboxBatch({ adapter, limit: batchSize });
        if (summary.processed) console.log(JSON.stringify(summary));
      });
    } catch (error) {
      console.error(`Notification outbox batch failed: ${error.message}`);
    }
    if (!stopping) await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
  }

  await pool.end();
  console.log(JSON.stringify({ event: "worker_health", worker: "notification-outbox", status: "stopped", pid: process.pid }));
}

process.on("SIGINT", () => { stopping = true; });
process.on("SIGTERM", () => { stopping = true; });

run().catch(async (error) => {
  console.error(`Notification worker did not start: ${error.message}`);
  await pool.end();
  process.exitCode = 1;
});
