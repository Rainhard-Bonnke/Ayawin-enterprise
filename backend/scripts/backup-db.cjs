const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

function buildBackupConfig(env, output) {
  let host;
  let port;
  let username;
  let database;
  let password;
  let sslMode;

  if (env.DATABASE_URL) {
    let url;
    try {
      url = new URL(env.DATABASE_URL);
    } catch {
      throw new Error('DATABASE_URL must be a valid PostgreSQL connection URL');
    }
    if (!['postgres:', 'postgresql:'].includes(url.protocol)) {
      throw new Error('DATABASE_URL must use PostgreSQL');
    }
    host = url.hostname;
    port = url.port || '5432';
    username = decodeURIComponent(url.username);
    database = decodeURIComponent(url.pathname.replace(/^\//, ''));
    password = url.password ? decodeURIComponent(url.password) : (env.DATABASE_PASSWORD || env.PGPASSWORD);
    sslMode = url.searchParams.get('sslmode') || (env.DATABASE_SSL === 'true' ? 'require' : env.PGSSLMODE);
  } else {
    host = env.DATABASE_HOST;
    port = env.DATABASE_PORT || '5432';
    username = env.DATABASE_USER;
    database = env.DATABASE_DB;
    password = env.DATABASE_PASSWORD || env.PGPASSWORD;
    sslMode = env.DATABASE_SSL === 'true' ? 'require' : env.PGSSLMODE;
  }

  if (!host || !username || !database) {
    throw new Error('Explicit database connection settings are required for a backup');
  }

  const childEnv = { ...env };
  if (password) childEnv.PGPASSWORD = password;
  else delete childEnv.PGPASSWORD;
  if (sslMode) childEnv.PGSSLMODE = sslMode;

  return {
    args: [
      '--host', host,
      '--port', String(port),
      '--username', username,
      '--dbname', database,
      '--format', 'plain',
      '--file', output,
      '--no-owner',
      '--no-privileges',
    ],
    env: childEnv,
  };
}

function getPgDumpPath(env) {
  return env.PG_DUMP_PATH || (
    process.platform === 'win32' && fs.existsSync(path.join(env.ProgramFiles || 'C:\\Program Files', 'PostgreSQL', '18', 'bin', 'pg_dump.exe'))
      ? path.join(env.ProgramFiles || 'C:\\Program Files', 'PostgreSQL', '18', 'bin', 'pg_dump.exe')
      : 'pg_dump'
  );
}

function runBackup() {
  const backupDir = process.env.BACKUP_DIR || path.resolve(__dirname, '..', 'backups');
  fs.mkdirSync(backupDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const output = path.join(backupDir, `ayawin-enterprise-${stamp}.sql`);
  const config = buildBackupConfig(process.env, output);
  const child = spawn(getPgDumpPath(process.env), config.args, { env: config.env, stdio: 'inherit' });

  child.on('error', (error) => {
    console.error(`pg_dump could not start: ${error.message}`);
    process.exitCode = 1;
  });
  child.on('exit', (code) => {
    if (code === 0) {
      const stats = fs.statSync(output);
      if (!stats.isFile() || stats.size === 0) {
        console.error('pg_dump completed without creating a non-empty backup file.');
        process.exitCode = 1;
        return;
      }
      console.log(`Backup written to ${output}`);
      return;
    }
    console.error(`pg_dump failed with exit code ${code}. Ensure PostgreSQL client tools are installed and on PATH.`);
    process.exitCode = code || 1;
  });
}

if (require.main === module) runBackup();

module.exports = { buildBackupConfig, getPgDumpPath };
