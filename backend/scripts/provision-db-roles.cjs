require("dotenv").config();
const { Pool } = require("pg");

const ownerConfig = process.env.DATABASE_URL
  ? {
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : undefined,
    }
  : {
      host: process.env.DATABASE_HOST || "localhost",
      port: Number(process.env.DATABASE_PORT || 5432),
      user: process.env.DATABASE_USER,
      password: process.env.DATABASE_PASSWORD,
      database: process.env.DATABASE_DB || "ayawin_enterprise",
      ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : undefined,
    };

const rolePasswords = [
  ["ayawin_app", process.env.DATABASE_APP_PASSWORD],
  ["ayawin_worker", process.env.DATABASE_WORKER_PASSWORD],
];

async function provisionRoles() {
  for (const [roleName, password] of rolePasswords) {
    if (!password || password.length < 32) {
      throw new Error(`${roleName} requires a DATABASE_*_PASSWORD of at least 32 characters`);
    }
  }

  const pool = new Pool(ownerConfig);
  try {
    const privilege = await pool.query(
      "SELECT rolsuper, rolcreaterole FROM pg_roles WHERE rolname = current_user",
    );
    if (!privilege.rows[0] || (!privilege.rows[0].rolsuper && !privilege.rows[0].rolcreaterole)) {
      throw new Error(
        "Database role provisioning requires a superuser or CREATEROLE owner connection",
      );
    }

    for (const [roleName, password] of rolePasswords) {
      const command = await pool.query(
        "SELECT format('ALTER ROLE %I WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS PASSWORD %L', $1::text, $2::text) AS sql",
        [roleName, password],
      );
      await pool.query(command.rows[0].sql);

      const verification = await pool.query(
        `SELECT role.rolsuper, role.rolbypassrls,
                EXISTS (
                  SELECT 1 FROM pg_class relation
                  WHERE relation.relowner = role.oid
                    AND relation.relnamespace = 'public'::regnamespace
                ) AS owns_public_objects
         FROM pg_roles role WHERE role.rolname = $1`,
        [roleName],
      );
      const role = verification.rows[0];
      if (!role || role.rolsuper || role.rolbypassrls || role.owns_public_objects) {
        throw new Error(
          `Provisioned role ${roleName} does not meet the restricted-role requirements`,
        );
      }
    }
    console.log("Restricted application and worker roles are configured and verified.");
  } finally {
    await pool.end();
  }
}

provisionRoles().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
