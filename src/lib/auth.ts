import { cookies } from "next/headers";
import { connectDB } from "./db";
import { SESSION_ABSOLUTE_MS, SESSION_COOKIE, SESSION_IDLE_MS } from "./config";
import {
  createSessionCookieValue,
  hashIp,
  parseSessionCookie,
  passwordFingerprint,
  sha256,
  userAgentFamily,
  verifyPassword,
} from "./tokens";
import { SessionModel } from "@/models";

export interface SessionInfo {
  tokenHash: string;
  expiresAt: Date;
  lastActiveAt: Date;
}

/** Verify the password and create a server-side session record. */
export async function loginWithPassword(
  password: string,
  ip: string,
  userAgent: string | null,
): Promise<{ ok: true; cookieValue: string } | { ok: false; reason: "invalid" }> {
  await connectDB();
  if (!verifyPassword(password)) return { ok: false, reason: "invalid" };

  const { value, sid, exp } = createSessionCookieValue();
  await SessionModel.create({
    tokenHash: sha256(sid),
    keyFingerprint: passwordFingerprint(),
    ipHash: hashIp(ip),
    userAgentFamily: userAgentFamily(userAgent),
    createdAt: new Date(),
    lastActiveAt: new Date(),
    expiresAt: new Date(Math.min(exp, Date.now() + SESSION_ABSOLUTE_MS)),
  });

  return { ok: true, cookieValue: value };
}

export async function revokeSession(sid: string) {
  await connectDB();
  await SessionModel.deleteOne({ tokenHash: sha256(sid) });
}

/**
 * Resolve the current admin session from the httpOnly cookie.
 * Every call checks the signed value, the database record, revocation,
 * the 12h absolute limit and the 30min idle limit.
 */
export async function getAdminSession(): Promise<SessionInfo | null> {
  const store = await cookies();
  const raw = store.get(SESSION_COOKIE)?.value;
  const parsed = parseSessionCookie(raw);
  if (!parsed) return null;

  await connectDB();
  const record = await SessionModel.findOne({ tokenHash: sha256(parsed.sid) }).lean();
  if (!record) return null;
  if (record.keyFingerprint !== passwordFingerprint()) return null;

  const now = Date.now();
  const lastActive = new Date(record.lastActiveAt).getTime();
  if (now - lastActive > SESSION_IDLE_MS) {
    await SessionModel.deleteOne({ _id: record._id });
    return null;
  }
  if (new Date(record.expiresAt).getTime() < now) return null;

  // Touch at most once a minute to avoid a write on every request.
  if (now - lastActive > 60_000) {
    await SessionModel.updateOne({ _id: record._id }, { $set: { lastActiveAt: new Date(now) } });
  }

  return {
    tokenHash: record.tokenHash,
    expiresAt: new Date(record.expiresAt),
    lastActiveAt: new Date(record.lastActiveAt),
  };
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(SESSION_ABSOLUTE_MS / 1000),
  };
}
