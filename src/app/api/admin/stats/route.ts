import { handleRouteError, ok, requireAdmin } from "@/lib/api";
import { ensureSeeded } from "@/lib/seed";
import { getDashboardStats } from "@/lib/stats";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const denied = await requireAdmin(req);
    if (denied) return denied;
    await ensureSeeded();
    const url = new URL(req.url);
    const range = Number(url.searchParams.get("range") ?? "30");
    const stats = await getDashboardStats(range);
    return ok(stats, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleRouteError(error);
  }
}
