import { z } from "zod";
import { connectDB } from "@/lib/db";
import { SubmissionModel } from "@/models";
import { ApiError, handleRouteError, logAudit, ok, parseJson, requireAdmin } from "@/lib/api";
import { STATUSES } from "@/lib/config";
import { objectIdSchema } from "@/lib/form-schema";
import { clearStatsCache } from "@/lib/stats";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  ids: z.array(objectIdSchema).min(1).max(200),
  action: z.enum(["status", "delete"]),
  status: z.enum(STATUSES).optional(),
});

export async function POST(req: Request) {
  try {
    const denied = await requireAdmin(req);
    if (denied) return denied;
    const input = await parseJson(req, schema);
    if (input.action === "status" && !input.status) {
      throw new ApiError(400, "INVALID_INPUT", "Choose a status for the selected responses.");
    }
    await connectDB();

    const ids = [...new Set(input.ids)];
    if (input.action === "status") {
      const result = await SubmissionModel.updateMany(
        { _id: { $in: ids } },
        { $set: { status: input.status } },
      );
      await logAudit("submission.bulk_status", `${result.modifiedCount} responses`, { status: String(input.status) });
      clearStatsCache();
      return ok({ updated: result.modifiedCount });
    }

    const result = await SubmissionModel.deleteMany({ _id: { $in: ids } });
    await logAudit("submission.bulk_delete", `${result.deletedCount} responses`);
    clearStatsCache();
    return ok({ deleted: result.deletedCount });
  } catch (error) {
    return handleRouteError(error);
  }
}
