const path = require("path");
const { Pool } = require("pg");
const dotenv = require("dotenv");
dotenv.config({ path: path.resolve(__dirname, "..", ".env") });

const poolConfig = process.env.DATABASE_URL
  ? {
      connectionString: process.env.DATABASE_URL,
      ...(process.env.DATABASE_APP_USER
        ? { user: process.env.DATABASE_APP_USER, password: process.env.DATABASE_APP_PASSWORD }
        : {}),
      ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : undefined,
      max: Number(process.env.PG_POOL_MAX || 20),
      idleTimeoutMillis: Number(process.env.PG_IDLE_TIMEOUT_MS || 30000),
      connectionTimeoutMillis: Number(process.env.PG_CONNECTION_TIMEOUT_MS || 5000),
    }
  : {
      host: process.env.DATABASE_HOST || "localhost",
      port: process.env.DATABASE_PORT ? Number(process.env.DATABASE_PORT) : 5432,
      user: process.env.DATABASE_APP_USER || process.env.DATABASE_USER,
      password: process.env.DATABASE_APP_PASSWORD || process.env.DATABASE_PASSWORD,
      database: process.env.DATABASE_DB || "ayawin_enterprise",
      ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : undefined,
      max: Number(process.env.PG_POOL_MAX || 20),
      idleTimeoutMillis: Number(process.env.PG_IDLE_TIMEOUT_MS || 30000),
      connectionTimeoutMillis: Number(process.env.PG_CONNECTION_TIMEOUT_MS || 5000),
    };

const pool = new Pool(poolConfig);

async function withTenantTransaction(companyId, work) {
  if (!companyId) throw new Error("companyId is required for tenant transaction");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('app.company_id', $1, true)", [String(companyId)]);
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    await client.query("SELECT set_config('app.company_id', '', true)").catch(() => {});
    client.release();
  }
}

pool.withTenantTransaction = withTenantTransaction;
module.exports = pool;
