import { sql } from "drizzle-orm";
import { hasDatabase } from "@/db";
import { dbOrNull } from "@/lib/catalog";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Health check — always 200 while the app is running.
 * The database is optional, so its state is reported but never makes the health check fail.
 */
export async function GET() {
  let database: "connected" | "not-configured" | "unreachable" = "not-configured";
  if (hasDatabase) {
    const d = await dbOrNull();
    if (d) {
      try {
        await d.execute(sql`select 1`);
        database = "connected";
      } catch {
        database = "unreachable";
      }
    } else {
      database = "unreachable";
    }
  }
  return Response.json(
    { ok: true, app: "up", database, orders: database === "connected" ? "enabled" : "disabled" },
    { headers: { "Cache-Control": "no-store" } },
  );
}
