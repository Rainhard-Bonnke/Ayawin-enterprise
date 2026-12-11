const pool = require("../db");

const IMPORT_HANDLERS = {
  customers: async (client, companyId, userId, row) => {
    await client.query(
      `INSERT INTO erp_customers (company_id, customer_code, name, email, tax_id, credit_limit, created_by)
       VALUES ($1,$2,$3,$4,$5,COALESCE($6,0),$7)
       ON CONFLICT (company_id, customer_code) DO UPDATE SET name = EXCLUDED.name, email = EXCLUDED.email, updated_at = NOW()`,
      [companyId, row.customer_code, row.name, row.email, row.tax_id, row.credit_limit, userId],
    );
  },
  items: async (client, companyId, userId, row) => {
    const defaultTaxGroup = await client.query(
      `SELECT id FROM erp_tax_groups
       WHERE company_id = $1 AND code = 'STD-VAT' AND is_active = TRUE AND is_deleted = FALSE`,
      [companyId],
    );
    if (!defaultTaxGroup.rowCount) throw new Error("Create a standard VAT tax group before importing saleable items");
    await client.query(
      `INSERT INTO erp_items (company_id, item_code, name, standard_cost, tax_group_id, created_by)
       VALUES ($1,$2,$3,COALESCE($4,0),$5,$6)
       ON CONFLICT (company_id, item_code) DO UPDATE SET name = EXCLUDED.name, updated_at = NOW()`,
      [companyId, row.item_code, row.name, row.standard_cost, defaultTaxGroup.rows[0].id, userId],
    );
  },
  attendance: async (client, companyId, userId, row) => {
    const emp = await client.query(
      "SELECT id FROM erp_employees WHERE company_id = $1 AND employee_code = $2",
      [companyId, row.employee_code],
    );
    if (!emp.rowCount) throw new Error(`Employee not found: ${row.employee_code}`);
    await client.query(
      `INSERT INTO erp_attendance (company_id, employee_id, attendance_date, hours_worked, overtime_hours, status, source, created_by)
       VALUES ($1,$2,$3,COALESCE($4,8),COALESCE($5,0),COALESCE($6,'present'),'import',$7)
       ON CONFLICT (employee_id, attendance_date) DO UPDATE SET hours_worked = EXCLUDED.hours_worked, updated_at = NOW()`,
      [
        companyId,
        emp.rows[0].id,
        row.attendance_date,
        row.hours_worked,
        row.overtime_hours,
        row.status,
        userId,
      ],
    );
  },
};

async function processImport({ companyId, userId, entityType, rows, fileName }) {
  const handler = IMPORT_HANDLERS[entityType];
  if (!handler) throw new Error(`Unsupported entity type: ${entityType}`);

  const jobResult = await pool.query(
    `INSERT INTO erp_import_jobs
       (company_id, entity_type, import_type, file_name, source_file, status,
        total_rows, row_count, success_rows, error_rows, error_count, report, created_by)
     VALUES ($1,$2,$2,$3,$3,'processing',$4,$4,0,0,0,'{}'::jsonb,$5)
     RETURNING *`,
    [companyId, entityType, fileName, rows.length, userId],
  );
  const job = jobResult.rows[0];

  const client = await pool.connect();
  const errors = [];
  let success = 0;

  try {
    await client.query("BEGIN");
    for (let i = 0; i < rows.length; i += 1) {
      try {
        await handler(client, companyId, userId, rows[i]);
        success += 1;
      } catch (err) {
        errors.push({ row: i + 1, error: err.message, data: rows[i] });
      }
    }
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }

  await pool.query(
    `UPDATE erp_import_jobs
     SET status = $2, success_rows = $3, error_rows = $4, errors = $5::jsonb,
         error_count = $4, report = jsonb_build_object('errors',$5::jsonb,'success',$3),
         applied_at=NOW(), updated_at=NOW()
     WHERE id = $1`,
    [
      job.id,
      errors.length ? "completed" : "completed",
      success,
      errors.length,
      JSON.stringify(errors),
    ],
  );

  return { job_id: job.id, total: rows.length, success, errors };
}

module.exports = { processImport, IMPORT_HANDLERS };
