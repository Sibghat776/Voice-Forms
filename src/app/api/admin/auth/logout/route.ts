import { cookies } from "next/headers";
import { clearSessionCookie } from "@/lib/auth";
import { handleRouteError, logAudit, ok, requireSameOrigin } from "@/lib/api";
import { SESSION_COOKIE } from "@/lib/config";
import { parseSessionCookie } from "@/lib/tokens";
import { revokeSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const originError = requireSameOrigin(req);
    if (originError) return originError;

    const store = await cookies();
    const parsed = parseSessionCookie(store.get(SESSION_COOKIE)?.value ?? null);
    if (parsed) await revokeSession(parsed.sid);
    await clearSessionCookie();
    await logAudit("auth.logout", "admin");
    return ok({ authenticated: false }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleRouteError(error);
  }
}
