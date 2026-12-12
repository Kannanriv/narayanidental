// Runs a real PostgreSQL server locally (no install/Docker needed) for development.
// Usage: npm run db:start   (keep this terminal open), then npm run db:migrate && npm run db:seed
import EmbeddedPostgres from "embedded-postgres";
import { existsSync } from "node:fs";
import path from "node:path";

const dataDir = path.resolve(".local-db");
const port = 5433;
const database = "narayani_dental";

const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: "postgres",
  password: "postgres",
  port,
  persistent: true,
  // Windows defaults to WIN1252, which can't store "₹" or Tamil text.
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
});

const firstRun = !existsSync(path.join(dataDir, "PG_VERSION"));
if (firstRun) await pg.initialise();
await pg.start();
if (firstRun) {
  try {
    await pg.createDatabase(database);
  } catch (e) {
    if (!String(e).includes("already exists")) throw e;
  }
}

console.log(`\n  PostgreSQL running → postgresql://postgres:postgres@localhost:${port}/${database}`);
console.log("  Press Ctrl+C to stop.\n");

const stop = async () => {
  await pg.stop();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
