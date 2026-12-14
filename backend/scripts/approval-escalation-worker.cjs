require("dotenv").config();
process.env.DATABASE_ROLE = "worker";

const { assertMigrationsReady } = require("../src/migrate");
const { escalateOverdueApprovalRequests } = require("../src/services/approvalWorkflowService");
const pool = require("../src/db");

const pollIntervalMs = Math.max(1000, Number(process.env.APPROVAL_ESCALATION_POLL_INTERVAL_MS || 30000));
const batchSize = Math.max(1, Math.min(500, Number(process.env.APPROVAL_ESCALATION_BATCH_SIZE || 50)));
let stopping = false;

async function runBatch() {
  const companies = await pool.query("SELECT id FROM erp_companies ORDER BY id");
  let processed = 0;
  let escalated = 0;
  for (const company of companies.rows) {
    const result = await escalateOverdueApprovalRequests(company.id, { limit: batchSize });
    processed += result.processed;
    escalated += result.escalated;
  }
  return { processed, escalated };
}

async function run() {
  await pool.assertRestrictedDatabaseRole();
  await assertMigrationsReady();
  console.log(JSON.stringify({ event: "worker_health", worker: "approval-escalation", status: "ready", pid: process.pid, poll_interval_ms: pollIntervalMs }));
  while (!stopping) {
    try {
      const summary = await pool.runWithSystemContext("approval-escalation-worker", runBatch);
      if (summary.escalated) console.log(JSON.stringify({ event: "approval_escalation_batch", ...summary }));
    } catch (error) {
      console.error(`Approval escalation batch failed: ${error.message}`);
    }
    if (!stopping) await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
  }
}

process.on("SIGINT", () => { stopping = true; });
process.on("SIGTERM", () => { stopping = true; });

run().catch((error) => {
  console.error(`Approval escalation worker did not start: ${error.message}`);
  process.exitCode = 1;
}).finally(async () => {
  await pool.end();
  console.log(JSON.stringify({ event: "worker_health", worker: "approval-escalation", status: "stopped", pid: process.pid }));
});
