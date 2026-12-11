const pool = require("../db");

function isCalendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function normalizeBudgetForecastFilters({ periodStart, periodEnd, limit = 24 } = {}) {
  if (!isCalendarDate(periodStart) || !isCalendarDate(periodEnd) || periodEnd < periodStart) {
    throw new Error("Choose a valid budget date range");
  }

  const rowLimit = Number(limit);
  if (!Number.isInteger(rowLimit) || rowLimit < 1 || rowLimit > 24) {
    throw new Error("Budget forecast row limit must be between 1 and 24");
  }

  return {
    periodStart,
    periodEnd,
    limit: rowLimit,
  };
}

function determineStatus(budget, actual, forecast) {
  const variance = actual - budget;
  const relativeVariance = budget === 0 ? 0 : Math.abs(variance) / budget;
  if (forecast > budget && actual > budget) return "Watch";
  if (variance >= 0) return "Ahead";
  if (relativeVariance <= 0.1) return "On track";
  return "Watch";
}

function toBudgetRows(rawRows = []) {
  return (rawRows || []).map((row) => {
    const budget = Number(row.budget || 0);
    const actual = Number(row.actual || 0);
    const forecast = Number(row.forecast || 0);
    return {
      id: row.id,
      department: String(row.department || "Unassigned"),
      budget,
      actual,
      forecast,
      approval_status: String(row.approval_status || "draft"),
      approval_history: row.approval_history || [],
      status: determineStatus(budget, actual, forecast),
      variance: actual - budget,
    };
  });
}

async function getBudgetForecastSnapshot(companyId, filters = {}, database = pool) {
  const normalized = normalizeBudgetForecastFilters(filters);

  const result = await database.query(
      `SELECT budget_line.id, budget_line.department, budget_line.budget, budget_line.actual,
              budget_line.forecast, budget_line.status AS approval_status,
              COALESCE((
                SELECT jsonb_agg(jsonb_build_object(
                  'status', approval_row.status,
                  'actions', approval_row.actions
                ) ORDER BY approval_row.requested_at)
                FROM erp_approval_requests approval_row
                WHERE approval_row.company_id=budget_line.company_id
                  AND approval_row.document_id=budget_line.id::text
                  AND approval_row.document_type='finance.budget'
              ), '[]'::jsonb) AS approval_history
       FROM erp_budget_forecast_lines budget_line
       WHERE budget_line.company_id = $1 AND budget_line.is_deleted=FALSE
         AND budget_line.period_start >= $2::date
         AND budget_line.period_end <= $3::date
       ORDER BY budget_line.period_start, budget_line.department
       LIMIT $4`,
      [companyId, normalized.periodStart, normalized.periodEnd, normalized.limit],
    );
  const rows = toBudgetRows(result.rows || []);
  const approvedRows = rows.filter((row) => row.approval_status === "approved");

  const totalBudget = approvedRows.reduce((sum, row) => sum + row.budget, 0);
  const totalActual = approvedRows.reduce((sum, row) => sum + row.actual, 0);
  const totalForecast = approvedRows.reduce((sum, row) => sum + row.forecast, 0);

  return {
    metrics: {
      total_budget: totalBudget,
      total_actual: totalActual,
      total_forecast: totalForecast,
      variance: totalActual - totalBudget,
    },
    lines: rows,
    assumptions: [],
    filters: normalized,
  };
}

module.exports = {
  normalizeBudgetForecastFilters,
  getBudgetForecastSnapshot,
  toBudgetRows,
};
