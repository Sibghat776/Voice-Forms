import { connectDB } from "@/lib/db";
import { AuditModel } from "@/models";
import { handleRouteError, ok, pageParams, requireAdmin } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const denied = await requireAdmin(req);
    if (denied) return denied;
    await connectDB();
    const url = new URL(req.url);
    const { page, limit, skip } = pageParams(url, 30, 100);
    const [total, rows] = await Promise.all([
      AuditModel.countDocuments({}),
      AuditModel.find({}).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    ]);

    return ok(
      {
        items: rows.map((row) => ({
          id: String(row._id),
          action: row.action,
          target: row.target,
          meta: row.meta ?? {},
          createdAt: new Date(row.createdAt).toISOString(),
        })),
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return handleRouteError(error);
  }
}
