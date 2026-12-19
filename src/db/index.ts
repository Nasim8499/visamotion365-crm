import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

/**
 * Connection string resolution.
 * Locally the app reads DATABASE_URL. On Vercel the Supabase integration injects
 * POSTGRES_URL (pooled) and POSTGRES_URL_NON_POOLING, so those are accepted too.
 */
function resolveUrl(): string {
  const url =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_URL_NON_POOLING ||
    "";
  if (!url) {
    throw new Error("DATABASE_URL is required (or POSTGRES_URL from the Supabase integration)");
  }
  return url;
}

/** node-postgres does not understand libpq ssl/pooler hints; TLS is configured on the pool instead. */
function cleanConnectionString(raw: string): string {
  try {
    const u = new URL(raw);
    for (const key of ["sslmode", "ssl", "pgbouncer", "supa", "sslnegotiation", "channel_binding"]) {
      u.searchParams.delete(key);
    }
    return u.toString();
  } catch {
    return raw;
  }
}

function isLocal(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

const databaseUrl = cleanConnectionString(resolveUrl());
const local = isLocal(new URL(databaseUrl).hostname);

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
};

export const pool =
  globalForDb.__arenaNextJsPostgresqlPool ??
  new Pool({
    connectionString: databaseUrl,
    // Managed Postgres (Supabase/Neon) terminates TLS with its own CA chain.
    ssl: local ? undefined : { rejectUnauthorized: false },
    // Keep the pool small: serverless functions scale by instance.
    max: local ? 10 : 3,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 15_000,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.__arenaNextJsPostgresqlPool = pool;
}

export const db = drizzle(pool);
