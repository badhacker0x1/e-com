import "dotenv/config";
import Database from "better-sqlite3";
import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * Takes a consistent snapshot of the SQLite database.
 *
 * Copying the file with `cp` while the server is running can capture a torn
 * database: SQLite may be mid-transaction, and the -wal and -shm sidecar files
 * hold committed data that a plain copy misses. VACUUM INTO asks SQLite itself
 * to write a complete, consistent, already-compacted copy, which is safe to run
 * against a live database.
 *
 * Usage:  npm run db:backup
 * Cron:   0 2 * * *  cd /srv/aurelle && /usr/bin/npm run db:backup
 */
const BACKUP_DIR = process.env.BACKUP_DIR ?? "backups";
const KEEP_COUNT = Number.parseInt(process.env.BACKUP_KEEP ?? "14", 10);

function databaseFile(): string {
  const url = process.env.DATABASE_URL;

  if (!url) {
    throw new Error("DATABASE_URL is not set. See .env.example.");
  }

  if (!url.startsWith("file:")) {
    throw new Error(
      `This script backs up a local SQLite file, but DATABASE_URL is "${url.split(":")[0]}:…". ` +
        "If you have moved to a hosted database, use that provider's backups instead.",
    );
  }

  return url.replace(/^file:/, "");
}

function pruneOldBackups(): void {
  if (!Number.isFinite(KEEP_COUNT) || KEEP_COUNT <= 0) return;

  const backups = readdirSync(BACKUP_DIR)
    .filter((name) => name.endsWith(".db"))
    .map((name) => ({
      name,
      path: join(BACKUP_DIR, name),
      modified: statSync(join(BACKUP_DIR, name)).mtimeMs,
    }))
    .sort((a, b) => b.modified - a.modified);

  for (const stale of backups.slice(KEEP_COUNT)) {
    rmSync(stale.path);
    console.log(`  pruned ${stale.name}`);
  }
}

function main(): void {
  const source = databaseFile();

  if (!existsSync(source)) {
    throw new Error(`No database at ${source}. Nothing to back up.`);
  }

  mkdirSync(BACKUP_DIR, { recursive: true });

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const target = join(BACKUP_DIR, `aurelle-${stamp}.db`);

  const database = new Database(source, { readonly: true });

  try {
    // Quoting matters: the path contains characters SQLite would otherwise
    // interpret. VACUUM INTO refuses to overwrite, so a unique name is required.
    database.exec(`VACUUM INTO '${target.replace(/'/g, "''")}'`);
  } finally {
    database.close();
  }

  const size = (statSync(target).size / 1024).toFixed(0);
  console.log(`backed up to ${target} (${size} KB)`);

  pruneOldBackups();
  console.log(`keeping the ${KEEP_COUNT} most recent backups`);
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
