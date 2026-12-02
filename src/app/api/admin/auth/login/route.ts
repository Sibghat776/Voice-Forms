import { z } from "zod";
import { cookies } from "next/headers";
import { fail, handleRouteError, logAudit, ok, parseJson, requireSameOrigin } from "@/lib/api";
import { clientIp, hashIp, userAgentFamily } from "@/lib/tokens";
import { hitRateLimit, rateLimitHeaders } from "@/lib/rate-limit";
import { loginWithPassword, sessionCookieOptions } from "@/lib/auth";
import { SESSION_COOKIE } from "@/lib/config";
import { ensureSeeded } from "@/lib/seed";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({ password: z.string().min(1).max(256) });

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function POST(req: Request) {
  try {
    const originError = requireSameOrigin(req);
    if (originError) return originError;

    const { password } = await parseJson(req, schema);
    const ip = clientIp(req.headers);
    const ipHash = hashIp(ip);

    const limited = await hitRateLimit(`login:${ipHash}`, 6, 15 * 60 * 1000);
    if (!limited.allowed) {
      return fail(429, "LOCKED_OUT", "Too many attempts. Please wait 15 minutes before trying again.");
    }

    await delay(420);
    const result = await loginWithPassword(password, ip, req.headers.get("user-agent"));
    if (!result.ok) {
      await logAudit("auth.login_failed", "admin", { ua: userAgentFamily(req.headers.get("user-agent")) });
      return fail(401, "INVALID_PASSWORD", "That password is not correct.");
    }

    const store = await cookies();
    store.set(SESSION_COOKIE, result.cookieValue, sessionCookieOptions());
    await logAudit("auth.login", "admin", { ua: userAgentFamily(req.headers.get("user-agent")) });
    await ensureSeeded().catch(() => undefined);

    return ok({ authenticated: true }, { headers: { "Cache-Control": "no-store", ...rateLimitHeaders(limited) } });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function GET() {
  return fail(405, "METHOD_NOT_ALLOWED", "Use POST to sign in.");
}
