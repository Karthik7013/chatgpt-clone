import { getDb } from "@/lib/mongodb";
import { apiError, apiOk } from "@/lib/api-response";

export const runtime = "nodejs";

/** Health check: verifies MongoDB is reachable. Used by uptime monitors. */
export async function GET() {
  try {
    const db = await getDb();
    await db.command({ ping: 1 });
    return apiOk({ ok: true });
  } catch (err) {
    return apiError("api/health", "Database unreachable.", 503, err);
  }
}
