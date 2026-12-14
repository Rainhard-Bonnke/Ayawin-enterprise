const path = require("path");
const { Pool } = require("pg");
const dotenv = require("dotenv");
const { AsyncLocalStorage } = require("async_hooks");
dotenv.config({ path: path.resolve(__dirname, "..", ".env") });

const tenantContext = new AsyncLocalStorage();

const databaseRole =
  process.env.DATABASE_ROLE === "worker"
    ? {
        user: process.env.DATABASE_WORKER_USER,
        password: process.env.DATABASE_WORKER_PASSWORD,
      }
    : process.env.DATABASE_ROLE === "migrations"
      ? {}
      : {
          user: process.env.DATABASE_APP_USER,
          password: process.env.DATABASE_APP_PASSWORD,
        };

const poolConfig = process.env.DATABASE_URL
  ? {
      connectionString: process.env.DATABASE_URL,
      ...(databaseRole.user ? databaseRole : {}),
      ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : undefined,
      max: Number(process.env.PG_POOL_MAX || 20),
      idleTimeoutMillis: Number(process.env.PG_IDLE_TIMEOUT_MS || 30000),
      connectionTimeoutMillis: Number(process.env.PG_CONNECTION_TIMEOUT_MS || 5000),
    }
  : {
      host: process.env.DATABASE_HOST || "localhost",
      port: process.env.DATABASE_PORT ? Number(process.env.DATABASE_PORT) : 5432,
      user: databaseRole.user || process.env.DATABASE_USER,
      password: databaseRole.password || process.env.DATABASE_PASSWORD,
      database: process.env.DATABASE_DB || "ayawin_enterprise",
      ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : undefined,
      max: Number(process.env.PG_POOL_MAX || 20),
      idleTimeoutMillis: Number(process.env.PG_IDLE_TIMEOUT_MS || 30000),
      connectionTimeoutMillis: Number(process.env.PG_CONNECTION_TIMEOUT_MS || 5000),
    };

const pool = new Pool(poolConfig);

function runWithTenantContext(companyId, callback) {
  if (!companyId || typeof callback !== "function") {
    throw new Error("A companyId and callback are required for tenant context");
  }
  return tenantContext.run({ companyId: String(companyId) }, callback);
}

function runWithLoginContext(identifier, callback) {
  if (typeof identifier !== "string" || !identifier.trim() || typeof callback !== "function") {
    throw new Error("A login identifier and callback are required for login context");
  }
  return tenantContext.run({ loginIdentifier: identifier.trim().toLowerCase() }, callback);
}

function runWithRefreshTokenContext(tokenHash, callback) {
  if (typeof tokenHash !== "string" || !tokenHash || typeof callback !== "function") {
    throw new Error("A refresh token hash and callback are required for refresh-token context");
  }
  return tenantContext.run({ refreshTokenHash: tokenHash }, callback);
}

function runWithSystemContext(reason, callback) {
  const allowedReasons = new Set([
    "approval-escalation-worker",
    "etims-outbox-worker",
    "hr-compliance-worker",
    "mpesa-outbox-worker",
    "notification-outbox-worker",
    "report-scheduler-worker",
  ]);
  if (!allowedReasons.has(reason) || typeof callback !== "function") {
    throw new Error("A recognized system-context reason and callback are required");
  }
  return tenantContext.run({ systemContext: reason }, callback);
}

function queryCommand(query) {
  const text = typeof query === "string" ? query : query?.text;
  return typeof text === "string" ? text.trim().split(/\s+/, 1)[0].toUpperCase() : "";
}

function contextKey(context) {
  return `${context.companyId || ""}\u0000${context.loginIdentifier || ""}\u0000${context.refreshTokenHash || ""}\u0000${context.systemContext || ""}`;
}

function wrapClient(client) {
  if (client.__ayawinTenantQueryWrapped) return;
  const query = client.query.bind(client);
  let inTransaction = false;
  let appliedContext = null;

  const setContext = async (context) => {
    await query(
      `SELECT set_config('app.company_id', $1, true),
              set_config('app.login_identifier', $2, true),
              set_config('app.refresh_token_hash', $3, true),
              set_config('app.system_context', $4, true)`,
      [
        context.companyId || "",
        context.loginIdentifier || "",
        context.refreshTokenHash || "",
        context.systemContext || "",
      ],
    );
    appliedContext = contextKey(context);
  };

  const execute = async (...args) => {
    const command = queryCommand(args[0]);
    const context = tenantContext.getStore();

    if (command === "BEGIN" || command === "START") {
      const result = await query(...args);
      inTransaction = true;
      appliedContext = null;
      if (context) await setContext(context);
      return result;
    }

    if (command === "COMMIT" || command === "END" || command === "ROLLBACK") {
      try {
        return await query(...args);
      } finally {
        inTransaction = false;
        appliedContext = null;
      }
    }

    if (!context) return query(...args);

    if (inTransaction) {
      const key = contextKey(context);
      if (appliedContext && appliedContext !== key) {
        throw new Error("Tenant context cannot change inside a database transaction");
      }
      if (!appliedContext) await setContext(context);
      return query(...args);
    }

    await query("BEGIN");
    inTransaction = true;
    try {
      await setContext(context);
      const result = await query(...args);
      await query("COMMIT");
      return result;
    } catch (error) {
      await query("ROLLBACK").catch(() => {});
      throw error;
    } finally {
      inTransaction = false;
      appliedContext = null;
    }
  };

  client.query = function (...args) {
    const callback = typeof args[args.length - 1] === "function" ? args.pop() : null;
    const result = execute(...args);
    if (callback) {
      result.then((value) => callback(null, value), callback);
      return undefined;
    }
    return result;
  };

  Object.defineProperty(client, "__ayawinTenantQueryWrapped", { value: true });
}

const connect = pool.connect.bind(pool);
pool.connect = function (callback) {
  if (typeof callback === "function") {
    return connect((error, client, release) => {
      if (client) wrapClient(client);
      callback(error, client, release);
    });
  }
  return connect().then((client) => {
    wrapClient(client);
    return client;
  });
};

const poolQuery = pool.query.bind(pool);
pool.query = function (...args) {
  const context = tenantContext.getStore();
  const callback = typeof args[args.length - 1] === "function" ? args.pop() : null;

  if (!context) {
    const result = poolQuery(...args);
    if (callback) {
      result.then((value) => callback(null, value), callback);
      return undefined;
    }
    return result;
  }

  const execute = (async () => {
    const client = await pool.connect();
    try {
      return await client.query(...args);
    } finally {
      client.release();
    }
  })();

  if (callback) {
    execute.then((value) => callback(null, value), callback);
    return undefined;
  }
  return execute;
};

async function assertRestrictedDatabaseRole(client = pool) {
  const result = await client.query(
    `SELECT role.rolsuper, role.rolbypassrls
     FROM pg_roles role
     WHERE role.rolname = current_user`,
  );
  const role = result.rows[0];
  if (!role || role.rolsuper || role.rolbypassrls) {
    throw new Error("Database role must be non-superuser and must not have BYPASSRLS");
  }
  return true;
}

async function withTenantTransaction(companyId, work) {
  if (!companyId || typeof work !== "function")
    throw new Error("companyId and work are required for tenant transaction");
  return runWithTenantContext(companyId, async () => {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const result = await work(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  });
}

pool.withTenantTransaction = withTenantTransaction;
pool.runWithTenantContext = runWithTenantContext;
pool.runWithLoginContext = runWithLoginContext;
pool.runWithRefreshTokenContext = runWithRefreshTokenContext;
pool.runWithSystemContext = runWithSystemContext;
pool.assertRestrictedDatabaseRole = assertRestrictedDatabaseRole;
module.exports = pool;
