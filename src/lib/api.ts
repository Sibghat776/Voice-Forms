import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import { getAdminSession } from "./auth";
import { SITE } from "./config";
import { connectDB } from "./db";
import { AuditModel } from "@/models";

export class ApiError extends Error {
  status: number;
  code: string;
  details?: Record<string, string>;

  constructor(status: number, code: string, message: string, details?: Record<string, string>) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export type ApiFailure = {
  ok: false;
  error: { code: string; message: string; details?: Record<string, string> };
};

export type ApiSuccess<T> = { ok: true; data: T };

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json<ApiSuccess<T>>({ ok: true, data }, init);
}

export function fail(status: number, code: string, message: string, details?: Record<string, string>) {
  return NextResponse.json<ApiFailure>({ ok: false, error: { code, message, details } }, { status });
}

export function handleRouteError(error: unknown): Response {
  if (error instanceof ApiError) {
    return fail(error.status, error.code, error.message, error.details);
  }
  if (error instanceof ZodError) {
    const details: Record<string, string> = {};
    for (const issue of error.issues) {
      const key = issue.path.join(".") || "_";
      if (!details[key]) details[key] = issue.message;
    }
    return fail(400, "VALIDATION_ERROR", "Some of the information is not valid. Please review it and try again.", details);
  }
  if (error instanceof SyntaxError) {
    return fail(400, "INVALID_JSON", "The request body was not valid JSON.");
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  if (message.includes("MongoServerError") || /E11000/.test(message)) {
    return fail(409, "CONFLICT", "That value is already in use.");
  }
  console.error(
    JSON.stringify({
      level: "error",
      scope: "api",
      message,
      name: error instanceof Error ? error.name : "Unknown",
    }),
  );
  return fail(500, "INTERNAL", "Something went wrong on our side. Please try again.");
}

export async function requireAdmin(req: Request): Promise<Response | null> {
  if (!isSafeMethod(req.method) && !isSameOrigin(req)) {
    return fail(403, "CSRF_REJECTED", "This request could not be verified. Please refresh the page and try again.");
  }
  const session = await getAdminSession();
  if (!session) {
    return fail(401, "UNAUTHORIZED", "Your admin session has expired. Please sign in again.");
  }
  return null;
}

/** Public mutating endpoints still require a same-origin browser request. */
export function requireSameOrigin(req: Request): Response | null {
  if (!isSafeMethod(req.method) && !isSameOrigin(req)) {
    return fail(403, "CSRF_REJECTED", "This request could not be verified. Please refresh the page and try again.");
  }
  return null;
}

export function isSafeMethod(method: string) {
  return method === "GET" || method === "HEAD" || method === "OPTIONS";
}

export function isSameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) {
    // Browsers always send Origin for cross-site and same-site POSTs.
    // Non-browser clients may omit it; in production we reject that too.
    return process.env.NODE_ENV !== "production";
  }
  const allowed = new Set<string>([new URL(req.url).origin, SITE.canonicalUrl]);
  const host = req.headers.get("host");
  if (host) {
    const proto = req.headers.get("x-forwarded-proto") ?? "https";
    allowed.add(`${proto}://${host}`);
  }
  return allowed.has(origin.replace(/\/$/, ""));
}

export async function parseJson<S extends ZodType>(req: Request, schema: S): Promise<ReturnType<S["parse"]>> {
  const contentLength = Number(req.headers.get("content-length") ?? "0");
  if (contentLength > 4_400_000) {
    throw new ApiError(413, "PAYLOAD_TOO_LARGE", "The submitted data is too large.");
  }
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new ApiError(400, "INVALID_JSON", "The request body was not valid JSON.");
  }
  return schema.parse(raw) as ReturnType<S["parse"]>;
}

export async function logAudit(action: string, target: string, meta?: Record<string, string | number>) {
  try {
    await connectDB();
    await AuditModel.create({ action, target, meta: meta ?? {}, createdAt: new Date() });
  } catch {
    console.error(JSON.stringify({ level: "warn", scope: "audit", message: "Audit write failed", action }));
  }
}

/** Escape user input before using it inside a RegExp. */
export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Reject Mongo operator injection anywhere in an input object. */
export function assertNoOperators(value: unknown, depth = 0): void {
  if (depth > 8) throw new ApiError(400, "INVALID_INPUT", "The submitted data is nested too deeply.");
  if (value === null || typeof value !== "object") return;
  if (Array.isArray(value)) {
    for (const item of value) assertNoOperators(item, depth + 1);
    return;
  }
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (key.startsWith("$") || key.includes(".")) {
      throw new ApiError(400, "INVALID_INPUT", "The submitted data contains an unsupported key.");
    }
    assertNoOperators(child, depth + 1);
  }
}

export function pageParams(url: URL, defaultLimit = 20, maxLimit = 100) {
  const page = Math.max(1, Number(url.searchParams.get("page") ?? "1") || 1);
  const limit = Math.min(maxLimit, Math.max(1, Number(url.searchParams.get("limit") ?? defaultLimit) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
}
