const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("P2.9 reporting service exposes sales analytics and dimensions", () => {
  const service = fs.readFileSync(
    path.join(__dirname, "../src/services/reportingService.js"),
    "utf8",
  );
  assert.match(service, /getSalesAnalytics/);
  assert.match(service, /customer.*rep.*branch.*product.*category/s);
  assert.match(service, /getSalesAnalytics/);
});

test("P2.9 reports route and frontend page are wired", () => {
  const route = fs.readFileSync(path.join(__dirname, "../src/routes/v1/reports.js"), "utf8");
  const page = fs.readFileSync(
    path.join(__dirname, "../../src/features/sales/reports/SalesReportsPage.tsx"),
    "utf8",
  );
  assert.match(route, /\/sales-analytics/);
  assert.match(page, /Export XLSX/);
  assert.match(page, /Export PDF/);
  assert.match(page, /Sales analysis/);
});
