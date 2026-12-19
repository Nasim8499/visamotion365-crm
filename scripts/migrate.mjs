/**
 * Applies the generated Drizzle migrations before `next build` runs on the host.
 * Safe to run repeatedly: Drizzle records applied migrations in __drizzle_migrations.
 * Skips quietly when no database is configured (e.g. a static preview build).
 */
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

const raw =
  process.env.DATABASE_URL ||
  process.env.POSTGRES_URL_NON_POOLING ||
  process.env.POSTGRES_URL ||
  "";

if (!raw) {
  console.log("[migrate] no DATABASE_URL/POSTGRES_URL set — skipping migrations");
  process.exit(0);
}

function clean(value) {
  try {
    const u = new URL(value);
    for (const key of ["sslmode", "ssl", "pgbouncer", "supa", "sslnegotiation", "channel_binding"]) {
      u.searchParams.delete(key);
    }
    return u.toString();
  } catch {
    return value;
  }
}

const connectionString = clean(raw);
const host = new URL(connectionString).hostname;
const local = host === "localhost" || host === "127.0.0.1" || host === "::1";

const pool = new Pool({
  connectionString,
  ssl: local ? undefined : { rejectUnauthorized: false },
  max: 1,
  connectionTimeoutMillis: 20_000,
});

try {
  console.log("[migrate] applying migrations to", host);
  await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
  console.log("[migrate] schema is up to date");
} catch (error) {
  console.error("[migrate] failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
