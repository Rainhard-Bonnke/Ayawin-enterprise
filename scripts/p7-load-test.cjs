const fs = require("node:fs");
const path = require("node:path");

const target = process.env.LOAD_TEST_TARGET || "http://127.0.0.1:4000";
const scenarios = [
  { name: "pos_sale", target: "/health", virtual_users: 50, duration_seconds: 60, p95_target_ms: 500 },
  { name: "invoice_posting", target: "/api/v1/platform/status", virtual_users: 20, duration_seconds: 120, p95_target_ms: 500 },
  { name: "stock_on_hand", target: "/api/v1/inventory/stock", virtual_users: 50, duration_seconds: 120, p95_target_ms: 1000 },
  { name: "ageing", target: "/api/v1/sales/receivables/ageing", virtual_users: 20, duration_seconds: 120, p95_target_ms: 1000 },
  { name: "branch_trial_balance", target: "/api/v1/finance/reports/trial-balance", virtual_users: 20, duration_seconds: 120, p95_target_ms: 1000 },
  { name: "payroll_run", target: "/api/v1/payroll/runs", virtual_users: 10, duration_seconds: 300, p95_target_ms: 2000 },
  { name: "dashboards", target: "/api/v1/reports/dashboard/summary", virtual_users: 25, duration_seconds: 120, p95_target_ms: 1000 },
];

const report = {
  target,
  generated_at: new Date().toISOString(),
  status: "prepared-not-executed",
  required_dataset: {
    invoices: "five years",
    stock_movements: 100000,
    employees: 500,
  },
  targets: [
    { name: "POS and posting", p95_ms: 500 },
    { name: "Critical stock and financial summaries", p95_ms: 1000 },
  ],
  scenarios,
};

const output = path.resolve(process.cwd(), "docs", "P7-LOAD-TEST-PLAN.json");
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
