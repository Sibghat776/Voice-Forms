import { connectDB } from "./db";
import { RateLimitModel } from "@/models";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
  count: number;
}

/**
 * MongoDB-backed fixed-window rate limiter. A TTL index removes old counters,
 * so no Redis or cron is required.
 */
export async function hitRateLimit(key: string, limit: number, windowMs: number): Promise<RateLimitResult> {
  await connectDB();
  const now = new Date();
  const windowEnd = new Date(now.getTime() + windowMs);

  const doc = await RateLimitModel.findOneAndUpdate(
    { key },
    [
      {
        $set: {
          count: { $cond: [{ $gt: ["$expiresAt", now] }, { $add: ["$count", 1] }, 1] },
          expiresAt: { $cond: [{ $gt: ["$expiresAt", now] }, "$expiresAt", windowEnd] },
        },
      },
    ],
    { upsert: true, returnDocument: "after", updatePipeline: true },
  ).lean();

  const count = doc?.count ?? 1;
  const expiresAt = doc?.expiresAt instanceof Date ? doc.expiresAt : new Date(doc?.expiresAt ?? windowEnd);
  return {
    allowed: count <= limit,
    remaining: Math.max(0, limit - count),
    retryAfterMs: Math.max(0, expiresAt.getTime() - Date.now()),
    count,
  };
}

export function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
  return {
    "Retry-After": String(Math.ceil(result.retryAfterMs / 1000)),
  };
}
