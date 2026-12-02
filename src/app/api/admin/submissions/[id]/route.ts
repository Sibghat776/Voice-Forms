import { z } from "zod";
import { connectDB } from "@/lib/db";
import { EventModel, FormModel, SubmissionModel } from "@/models";
import { ApiError, handleRouteError, logAudit, ok, parseJson, requireAdmin } from "@/lib/api";
import { objectIdSchema } from "@/lib/form-schema";
import { STATUSES } from "@/lib/config";
import { clearStatsCache } from "@/lib/stats";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function getId(params: Promise<{ id: string }>) {
  const { id } = await params;
  const parsed = objectIdSchema.safeParse(id);
  if (!parsed.success) throw new ApiError(400, "INVALID_ID", "That response identifier is not valid.");
  return id;
}

const patchSchema = z.object({
  status: z.enum(STATUSES).optional(),
  note: z.string().max(4000).optional(),
});

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const denied = await requireAdmin(req);
    if (denied) return denied;
    const id = await getId(params);
    await connectDB();
    const submission = await SubmissionModel.findById(id).lean();
    if (!submission) throw new ApiError(404, "NOT_FOUND", "That response could not be found.");

    const [form, event] = await Promise.all([
      FormModel.findById(submission.formId).select("title slug fields theme").lean(),
      EventModel.findById(submission.eventId).select("name").lean(),
    ]);

    return ok(
      {
        submission: {
          id: String(submission._id),
          refNo: submission.refNo,
          status: submission.status,
          note: submission.note,
          answers: submission.answers,
          files: submission.files,
          consent: submission.consent,
          userAgentFamily: submission.userAgentFamily,
          createdAt: new Date(submission.createdAt).toISOString(),
          updatedAt: new Date(submission.updatedAt).toISOString(),
        },
        form: form
          ? { id: String(form._id), title: form.title, slug: form.slug, fields: form.fields ?? [] }
          : null,
        event: event ? { id: String(event._id), name: event.name } : null,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const denied = await requireAdmin(req);
    if (denied) return denied;
    const id = await getId(params);
    const input = await parseJson(req, patchSchema);
    await connectDB();

    const update: Record<string, unknown> = {};
    if (input.status) update.status = input.status;
    if (input.note !== undefined) update.note = input.note;

    const submission = await SubmissionModel.findByIdAndUpdate(id, { $set: update }, { returnDocument: "after" }).lean();
    if (!submission) throw new ApiError(404, "NOT_FOUND", "That response could not be found.");

    await logAudit("submission.updated", submission.refNo, {
      status: submission.status,
      form: String(submission.formId),
    });
    clearStatsCache();
    return ok({ status: submission.status, note: submission.note });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const denied = await requireAdmin(req);
    if (denied) return denied;
    const id = await getId(params);
    await connectDB();
    const submission = await SubmissionModel.findByIdAndDelete(id).lean();
    if (!submission) throw new ApiError(404, "NOT_FOUND", "That response could not be found.");
    await logAudit("submission.deleted", submission.refNo, { form: String(submission.formId) });
    clearStatsCache();
    return ok({ deleted: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
