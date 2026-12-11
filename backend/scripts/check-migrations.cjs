const fs = require("node:fs/promises");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { validateMigrationFiles } = require("../src/migrate");

const ROOT = path.resolve(__dirname, "..");
const MIGRATIONS_DIR = path.join(ROOT, "migrations");
const MIGRATION_PATH = "backend/migrations";
const NOOP_097 = "SELECT 1;";
const NON_BUSINESS_TABLES = new Set([
  "erp_migration_checksums",
  "erp_permission_codes",
  "erp_role_permissions",
  "erp_role_templates",
  "erp_roles",
  "erp_schema_migrations",
  "erp_user_roles",
]);

function stripComments(sql) {
  return sql.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/--[^\r\n]*/g, " ");
}

function normalizeTableName(name) {
  return name.replace(/"/g, "").split(".").pop().toLowerCase();
}

function isBusinessTable(table) {
  return table.startsWith("erp_") && !NON_BUSINESS_TABLES.has(table);
}

function tableWasCreated(sql, tableName) {
  const createTablePattern = /\bCREATE\s+(?:TEMP(?:ORARY)?\s+)?TABLE\s+(?!IF\s+NOT\s+EXISTS\b)(?:(?:[a-z_][\w$]*)\s*\.\s*)?("?[\w$]+"?)/gi;
  let match;
  while ((match = createTablePattern.exec(sql))) {
    if (normalizeTableName(match[1]) === tableName) return true;
  }
  return false;
}

function isHiddenBusinessRowUpdate(setClause) {
  return /\b(?:is_deleted|hidden|is_hidden|archived|is_archived)\s*=\s*(?:TRUE|1|'true')\b/i.test(setClause)
    || /\b(?:is_active|active|is_enabled|enabled)\s*=\s*(?:FALSE|0|'false')\b/i.test(setClause)
    || /\bdeleted_at\s*=\s*(?:NOW\s*\(\s*\)|CURRENT_TIMESTAMP|COALESCE\s*\()/i.test(setClause)
    || /\bstatus\s*=\s*['"](?:void|cancelled|deleted|archived|hidden|inactive)['"]/i.test(setClause)
    || /\b(?:opening_(?:debit|credit)|period_(?:debit|credit)|closing_(?:debit|credit)|quantity)\s*=\s*0(?:\D|$)/i.test(setClause);
}

function validateMigrationSql(sql, file) {
  const source = stripComments(sql);
  const destructiveTargets = [
    { expression: /\bDELETE\s+FROM\s+(?:ONLY\s+)?(?:(?:[a-z_][\w$]*)\s*\.\s*)?("?[\w$]+"?)/gi, operation: "delete" },
    { expression: /\bTRUNCATE\s+(?:TABLE\s+)?(?:(?:[a-z_][\w$]*)\s*\.\s*)?("?[\w$]+"?)/gi, operation: "truncate" },
    { expression: /\bDROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:(?:[a-z_][\w$]*)\s*\.\s*)?("?[\w$]+"?)/gi, operation: "drop" },
    { expression: /\bALTER\s+TABLE\s+(?:(?:[a-z_][\w$]*)\s*\.\s*)?("?[\w$]+"?)[\s\S]*?\bDROP\s+COLUMN\b/gi, operation: "drop-column" },
  ];

  for (const { expression, operation } of destructiveTargets) {
    let match;
    while ((match = expression.exec(source))) {
      const table = normalizeTableName(match[1]);
      if (!isBusinessTable(table) || tableWasCreated(source, table)) continue;
      throw new Error(`Migration ${file} may not delete existing business rows (${operation} on ${table})`);
    }
  }

  const updatePattern = /\bUPDATE\s+(?:(?:ONLY)\s+)?(?:(?:[a-z_][\w$]*)\s*\.\s*)?("?[\w$]+"?)\s+SET\s+([\s\S]*?)(?=\bWHERE\b|\bFROM\b|;|$)/gi;
  let update;
  while ((update = updatePattern.exec(source))) {
    const table = normalizeTableName(update[1]);
    if (!isBusinessTable(table) || tableWasCreated(source, table)) continue;
    if (isHiddenBusinessRowUpdate(update[2])) {
      throw new Error(`Migration ${file} may not hide existing business rows (update on ${table})`);
    }
  }
}

function gitShow(ref, relativePath) {
  try {
    return execFileSync("git", ["show", `${ref}:${relativePath}`], { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    return null;
  }
}

function normalizeLineEndings(value) {
  return value.replace(/\r\n/g, "\n");
}

function isApproved097Noop(sql) {
  return stripComments(sql).replace(/\s+/g, "").toUpperCase() === NOOP_097.replace(/\s+/g, "").toUpperCase();
}

function validateTenantRlsMigration(sql, file) {
  if (file !== "150_force_tenant_rls_all_tables.sql") return;
  if (!/\bFORCE\s+ROW\s+LEVEL\s+SECURITY\b/i.test(sql)) {
    throw new Error(`Migration ${file} must force row-level security on tenant tables`);
  }
  if (!/information_schema\.columns[\s\S]*column_name='company_id'/i.test(sql)) {
    throw new Error(`Migration ${file} must discover every table with company_id`);
  }
  if (!/app\.company_id/i.test(sql) || !/\bWITH\s+CHECK\b/i.test(sql)) {
    throw new Error(`Migration ${file} must enforce company_id reads and writes`);
  }
  for (const role of ["ayawin_app", "ayawin_worker", "ayawin_migrations"]) {
    if (!sql.includes(role)) throw new Error(`Migration ${file} must define ${role}`);
  }
}

async function checkMigrations(baseRef = process.env.MIGRATION_BASE_REF || "origin/main") {
  const files = (await fs.readdir(MIGRATIONS_DIR)).filter((file) => file.endsWith(".sql")).sort();
  await validateMigrationFiles(files);

  if (/^0+$/.test(baseRef || "")) baseRef = "INITIAL_COMMIT";
  let baseExists = false;
  if (baseRef && baseRef !== "INITIAL_COMMIT") {
    try {
      baseExists = Boolean(execFileSync("git", ["rev-parse", "--verify", baseRef], {
        cwd: ROOT,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      }).trim());
    } catch {
      baseExists = false;
    }
  }

  if (!baseExists && baseRef !== "INITIAL_COMMIT") {
    throw new Error(`Migration comparison base ${baseRef} is unavailable`);
  }

  const currentFiles = new Set(files);
  if (baseExists) {
    const baselineFiles = execFileSync("git", ["ls-tree", "-r", "--name-only", baseRef, MIGRATION_PATH], {
      cwd: ROOT,
      encoding: "utf8",
    }).trim().split(/\r?\n/).filter((file) => file.endsWith(".sql"));
    for (const file of baselineFiles) {
      const name = path.basename(file);
      if (!currentFiles.has(name)) throw new Error(`Shipped migration ${name} was removed`);
    }
  }

  for (const file of files) {
    const relativePath = `${MIGRATION_PATH}/${file}`;
    const sql = await fs.readFile(path.join(MIGRATIONS_DIR, file), "utf8");
    const previousSql = baseExists ? gitShow(baseRef, relativePath) : null;
    if (previousSql !== null && normalizeLineEndings(previousSql) !== normalizeLineEndings(sql)) {
      if (file !== "097_remove_demo_fixture_data.sql" || !isApproved097Noop(sql)) {
        throw new Error(`Shipped migration ${file} changed after release`);
      }
      validateTenantRlsMigration(sql, file);
    }
    if (previousSql === null || normalizeLineEndings(previousSql) !== normalizeLineEndings(sql)) {
      if (baseExists || previousSql === null) validateMigrationSql(sql, file);
    }
  }

  return { files: files.length, baseRef: baseExists ? baseRef : null };
}

if (require.main === module) {
  checkMigrations().then((result) => {
    console.log(`Validated ${result.files} migrations against ${result.baseRef || "initial commit"}`);
  }).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { checkMigrations, isHiddenBusinessRowUpdate, validateMigrationSql };
