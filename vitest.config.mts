import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/**
 * The test database path is fixed rather than random so it can be declared in
 * `test.env` here — values set in globalSetup do not reach the test workers.
 */
const TEST_DATABASE_URL = "file:./tests/.tmp/test.db";

export default defineConfig({
  resolve: {
    // Mirrors the "@/*" path alias in tsconfig.json.
    alias: { "@": fileURLToPath(new URL(".", import.meta.url)) },
  },
  test: {
    globalSetup: ["./tests/global-setup.ts"],
    // The integration suites share one SQLite file and each truncates tables
    // in beforeEach, so they must not run concurrently.
    fileParallelism: false,
    env: { DATABASE_URL: TEST_DATABASE_URL },
    include: ["lib/**/*.test.ts", "tests/**/*.test.ts"],
  },
});
