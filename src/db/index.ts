import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

/**
 * Database connection — 100% optional. No environment variable is required to build or run the site.
 *
 * - No DATABASE_URL            → the store runs on the built-in catalogue (orders/newsletter/contact answer 503).
 * - Valid DATABASE_URL (Neon…) → products, orders, newsletter and contact are stored in Postgres;
 *                                tables are created automatically on the first request.
 *
 * Safety rules:
 * - Never throws at import time.
 * - Never connects during `next build` (no pool is created in the build phase).
 * - Ignores malformed URLs, and ignores localhost URLs on Vercel (a local database can never be reached there —
 *   this happens when a local .env file is uploaded by mistake).
 */
function resolveDatabaseUrl(): string {
  const raw = process.env.DATABASE_URL?.trim() ?? "";
  if (!raw) return "";
  if (process.env.NEXT_PHASE === "phase-production-build") return ""; // build never touches the database

  let host = "";
  try {
    const u = new URL(raw);
    if (!/^postgres(ql)?:$/.test(u.protocol)) throw new Error("not a postgres URL");
    host = u.hostname;
  } catch {
    console.warn("[db] DATABASE_URL is not a valid postgres:// URL — running without a database.");
    return "";
  }
  if (process.env.VERCEL && /^(localhost|127\.0\.0\.1|::1|0\.0\.0\.0)$/.test(host)) {
    console.warn("[db] DATABASE_URL points to localhost, which is unreachable on Vercel — running without a database.");
    return "";
  }
  return raw;
}

const databaseUrl = resolveDatabaseUrl();

export const hasDatabase = databaseUrl.length > 0;

const globalForDb = globalThis as typeof globalThis & { __novPool?: Pool };

function createPool() {
  const p = new Pool({
    connectionString: databaseUrl,
    max: 5,
    connectionTimeoutMillis: 3000, // fail fast instead of hanging a request
    idleTimeoutMillis: 30000,
  });
  // an idle client losing its connection must never crash the server
  p.on("error", (err) => console.error("[db] idle client error:", err.message));
  return p;
}

export const pool: Pool | null = hasDatabase ? (globalForDb.__novPool ??= createPool()) : null;

export const db: NodePgDatabase | null = pool ? drizzle(pool) : null;
