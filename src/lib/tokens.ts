import crypto from "node:crypto";
import { getEnv } from "./config";

const SALT = "voice-forms/v1";

export function deriveKey(info: string, length = 32): Buffer {
  const { ADMIN_PASSWORD } = getEnv();
  return Buffer.from(crypto.hkdfSync("sha256", ADMIN_PASSWORD, SALT, info, length));
}

export function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

/** Timing-safe password comparison using fixed-length digests. */
export function verifyPassword(candidate: string): boolean {
  const { ADMIN_PASSWORD } = getEnv();
  const a = crypto.createHash("sha256").update(candidate).digest();
  const b = crypto.createHash("sha256").update(ADMIN_PASSWORD).digest();
  return crypto.timingSafeEqual(a, b) && candidate.length > 0;
}

export function passwordFingerprint(): string {
  return crypto.createHmac("sha256", deriveKey("fingerprint")).update("admin-v1").digest("hex");
}

function hmacHex(key: Buffer, data: string): string {
  return crypto.createHmac("sha256", key).update(data).digest("hex");
}

export type ParsedSession = { sid: string; exp: number };

/** Cookie value: `sid.exp.signature` where sid is random and the rest is signed. */
export function createSessionCookieValue(): { value: string; sid: string; exp: number } {
  const sid = crypto.randomBytes(24).toString("base64url");
  const exp = Date.now() + 12 * 60 * 60 * 1000;
  const sig = hmacHex(deriveKey("session"), `${sid}.${exp}`);
  return { value: `${sid}.${exp}.${sig}`, sid, exp };
}

export function parseSessionCookie(value: string | undefined | null): ParsedSession | null {
  if (!value) return null;
  const parts = value.split(".");
  if (parts.length !== 3) return null;
  const [sid, expRaw, sig] = parts;
  const exp = Number(expRaw);
  if (!sid || !Number.isFinite(exp) || exp < Date.now()) return null;
  const expected = Buffer.from(hmacHex(deriveKey("session"), `${sid}.${exp}`), "hex");
  const provided = Buffer.from(sig, "hex");
  if (provided.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(expected, provided)) return null;
  return { sid, exp };
}

/** Short-lived signed token that lets a submitter download their own receipt. */
export function createReceiptToken(submissionId: string, ttlMs = 7 * 24 * 60 * 60 * 1000): string {
  const exp = Date.now() + ttlMs;
  const sig = hmacHex(deriveKey("receipt"), `${submissionId}.${exp}`);
  return `${exp}.${sig}`;
}

export function verifyReceiptToken(submissionId: string, token: string | null | undefined): boolean {
  if (!token) return false;
  const [expRaw, sig] = token.split(".");
  const exp = Number(expRaw);
  if (!sig || !Number.isFinite(exp) || exp < Date.now()) return false;
  const expected = Buffer.from(hmacHex(deriveKey("receipt"), `${submissionId}.${exp}`), "hex");
  const provided = Buffer.from(sig, "hex");
  if (provided.length !== expected.length) return false;
  return crypto.timingSafeEqual(expected, provided);
}

/** Salted, non-reversible IP identifier. Raw IPs are never stored. */
export function hashIp(ip: string): string {
  const salt = deriveKey("ip-salt");
  return crypto.createHmac("sha256", salt).update(ip || "unknown").digest("hex").slice(0, 32);
}

export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return headers.get("x-real-ip") ?? "unknown";
}

export function userAgentFamily(ua: string | null): string {
  if (!ua) return "unknown";
  if (/bot|crawl|spider|headless/i.test(ua)) return "bot";
  if (/Edg\//.test(ua)) return "Edge";
  if (/OPR\//.test(ua)) return "Opera";
  if (/Chrome\//.test(ua)) return "Chrome";
  if (/Safari\//.test(ua)) return "Safari";
  if (/Firefox\//.test(ua)) return "Firefox";
  return "other";
}

export function maskPhone(phone: string): string {
  if (phone.length < 6) return "***";
  return `${phone.slice(0, 3)}****${phone.slice(-3)}`;
}
