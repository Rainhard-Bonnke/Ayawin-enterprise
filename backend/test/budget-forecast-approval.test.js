const test = require("node:test");
const assert = require("node:assert/strict");
const {
  getBudgetForecastSnapshot,
  normalizeBudgetForecastFilters,
} = require("../src/services/budgetForecastService");

test("budget forecast filters validate calendar dates and date order", () => {
  assert.throws(
    () => normalizeBudgetForecastFilters({ periodStart: "2026-02-30", periodEnd: "2026-12-31" }),
    /valid budget date range/,
  );
  assert.throws(
    () => normalizeBudgetForecastFilters({ periodStart: "2026-12-31", periodEnd: "2026-01-01" }),
    /valid budget date range/,
  );
});

test("budget metrics include approved lines only and preserve pending lines for approval review", async () => {
  const snapshot = await getBudgetForecastSnapshot("company-1", {
    periodStart: "2026-01-01",
    periodEnd: "2026-12-31",
  }, {
    async query(sql, values) {
      assert.match(sql, /approval_row\.document_type='finance\.budget'/);
      assert.deepEqual(values, ["company-1", "2026-01-01", "2026-12-31", 24]);
      return {
        rows: [
          {
            id: "approved-budget",
            department: "Operations",
            budget: "1000.00",
            actual: "850.00",
            forecast: "950.00",
            approval_status: "approved",
            approval_history: [],
          },
          {
            id: "pending-budget",
            department: "Sales",
            budget: "500.00",
            actual: "0.00",
            forecast: "500.00",
            approval_status: "pending_approval",
            approval_history: [{ status: "pending", actions: [] }],
          },
        ],
      };
    },
  });

  assert.deepEqual(snapshot.metrics, {
    total_budget: 1000,
    total_actual: 850,
    total_forecast: 950,
    variance: -150,
  });
  assert.equal(snapshot.lines.length, 2);
  assert.equal(snapshot.lines[1].approval_status, "pending_approval");
  assert.equal(snapshot.lines[1].approval_history[0].status, "pending");
  assert.deepEqual(snapshot.assumptions, []);
});

test("budget data query failures are surfaced instead of replaced with demo values", async () => {
  await assert.rejects(
    getBudgetForecastSnapshot("company-1", {
      periodStart: "2026-01-01",
      periodEnd: "2026-12-31",
    }, {
      async query() {
        throw new Error("database unavailable");
      },
    }),
    /database unavailable/,
  );
});
