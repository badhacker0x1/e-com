import Database from "better-sqlite3";
import { mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

/**
 * Creates a throwaway SQLite database for the integration tests.
 *
 * The committed migration SQL is applied to a brand-new file rather than
 * shelling out to `prisma db push`. Three reasons:
 *  1. It is not a destructive operation — nothing existing is ever touched.
 *  2. It runs exactly the SQL production will run, so a migration that is
 *     wrong fails here too; `db push` would paper over that by diffing the
 *     schema instead.
 *  3. No subprocess, so setup is fast and its errors are readable.
 *
 * The path matches `test.env.DATABASE_URL` in vitest.config.ts.
 */
const TEST_DIR = "tests/.tmp";
const TEST_DB_PATH = join(TEST_DIR, "test.db");
const MIGRATIONS_DIR = "prisma/migrations";

export function setup() {
  rmSync(TEST_DIR, { recursive: true, force: true });
  mkdirSync(TEST_DIR, { recursive: true });

  const migrationDirs = readdirSync(MIGRATIONS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    // Prisma names migrations with a sortable timestamp prefix.
    .sort();

  if (migrationDirs.length === 0) {
    throw new Error(
      `No migrations found in ${MIGRATIONS_DIR}. Run "npm run db:migrate" first.`,
    );
  }

  const database = new Database(TEST_DB_PATH);

  try {
    database.pragma("foreign_keys = ON");

    for (const name of migrationDirs) {
      const sql = readFileSync(
        join(MIGRATIONS_DIR, name, "migration.sql"),
        "utf8",
      );
      database.exec(sql);
    }
  } finally {
    database.close();
  }
}

export function teardown() {
  rmSync(TEST_DIR, { recursive: true, force: true });
}
