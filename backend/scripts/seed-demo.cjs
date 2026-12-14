require("dotenv").config();
process.env.DATABASE_ROLE = "migrations";
const fs = require("fs/promises");
const path = require("path");
const pool = require("../src/db");
const { ensureErpFoundation } = require("../src/erpBootstrap");
const { newlyInsertedSeedRows, SEED_RECORDS_BY_FILE } = require("./demo-seed-manifest.cjs");

async function seedDemo() {
  if (process.env.NODE_ENV === "production")
    throw new Error("Demo seeds are disabled in production");
  await ensureErpFoundation();
  const directory = path.join(__dirname, "..", "seeds", "demo");
  const files = (await fs.readdir(directory)).filter((file) => file.endsWith(".sql")).sort();
  const companyResult = await pool.query(
    "SELECT id FROM erp_companies WHERE code = 'MARTIN' AND is_deleted = FALSE",
  );
  const companyId = companyResult.rows[0]?.id;
  if (!companyId)
    throw new Error("Demo company MARTIN must exist before demo seed data is applied");
  return pool.runWithTenantContext(companyId, async () => {
    const client = await pool.connect();
  try {
    for (const file of files) {
      await client.query("BEGIN");
      try {
        await client.query("SELECT set_config('app.company_id', $1, true)", [companyId]);
        const newRows = [];
        for (const entry of SEED_RECORDS_BY_FILE[file] || []) {
          const before = await client.query(
            `SELECT id FROM ${entry.table}
             WHERE company_id = $1 AND ${entry.keyColumn} = ANY($2::text[])`,
            [companyId, entry.keys],
          );
          newRows.push({ entry, previousIds: before.rows.map((row) => row.id) });
        }

        await client.query(await fs.readFile(path.join(directory, file), "utf8"));

        for (const { entry, previousIds } of newRows) {
          const after = await client.query(
            `SELECT id FROM ${entry.table}
             WHERE company_id = $1 AND ${entry.keyColumn} = ANY($2::text[])`,
            [companyId, entry.keys],
          );
          for (const row of newlyInsertedSeedRows(previousIds, after.rows)) {
            await client.query(
              `INSERT INTO erp_demo_seed_records (company_id, table_name, row_id, seed_file)
               VALUES ($1, $2, $3, $4)
               ON CONFLICT (company_id, table_name, row_id) DO NOTHING`,
              [companyId, entry.table, row.id, file],
            );
          }
        }
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
    }
  } finally {
    client.release();
  }
  return files;
  });
}

if (require.main === module) {
  seedDemo()
    .then((files) => console.log(`Applied ${files.length} demo seed files`))
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}

module.exports = { seedDemo };
