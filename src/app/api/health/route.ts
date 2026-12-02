import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { hasEnv } from "@/lib/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Readiness probe. Deliberately leaks no configuration or error details. */
export async function GET() {
  if (!hasEnv()) {
    return NextResponse.json({ status: "unavailable", database: "unconfigured" }, { status: 503 });
  }
  try {
    await connectDB();
    const db = mongoose.connection.db;
    if (!db) throw new Error("no db");
    await db.admin().ping();
    return NextResponse.json({ status: "ok", database: "ready" }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ status: "degraded", database: "unreachable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
