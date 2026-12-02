import { handleRouteError, ok, requireAdmin } from "@/lib/api";
import { getAnalytics } from "@/lib/analytics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const denied = await requireAdmin(req);
    if (denied) return denied;
    const url = new URL(req.url);
    const data = await getAnalytics(url.searchParams.get("formId"));
    return ok(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleRouteError(error);
  }
}
