import { connectDB } from "@/lib/db";
import { CounterModel, EventModel, FormEventModel, FormModel, SubmissionModel } from "@/models";
import { ApiError, handleRouteError, logAudit, ok, parseJson, requireAdmin } from "@/lib/api";
import { formInputSchema, isInputField, objectIdSchema } from "@/lib/form-schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function getId(params: Promise<{ id: string }>) {
  const { id } = await params;
  const parsed = objectIdSchema.safeParse(id);
  if (!parsed.success) throw new ApiError(400, "INVALID_ID", "That form identifier is not valid.");
  return id;
}

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const denied = await requireAdmin(req);
    if (denied) return denied;
    const id = await getId(params);
    await connectDB();
    const form = await FormModel.findById(id).lean();
    if (!form) throw new ApiError(404, "NOT_FOUND", "That form could not be found.");
    const [event, responseCount, eventById] = await Promise.all([
      EventModel.findById(form.eventId).select("name slug status").lean(),
      SubmissionModel.countDocuments({ formId: form._id }),
      EventModel.find().select("name").sort({ createdAt: -1 }).lean(),
    ]);
    return ok(
      {
        form: {
          id: String(form._id),
          eventId: String(form.eventId),
          title: form.title,
          slug: form.slug,
          status: form.status,
          fields: form.fields ?? [],
          theme: form.theme,
          settings: form.settings,
          createdAt: new Date(form.createdAt).toISOString(),
          updatedAt: new Date(form.updatedAt).toISOString(),
        },
        event: event ? { id: String(event._id), name: event.name, slug: event.slug } : null,
        events: eventById.map((entry) => ({ id: String(entry._id), name: entry.name })),
        responseCount,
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
    const input = await parseJson(req, formInputSchema.partial());
    await connectDB();

    const form = await FormModel.findById(id).lean();
    if (!form) throw new ApiError(404, "NOT_FOUND", "That form could not be found.");

    if (input.slug && input.slug !== form.slug) {
      const exists = await FormModel.findOne({ slug: input.slug, _id: { $ne: id } }).lean();
      if (exists) throw new ApiError(409, "SLUG_TAKEN", "That public link is already in use.");
    }
    if (input.eventId && String(input.eventId) !== String(form.eventId)) {
      const event = await EventModel.findById(input.eventId).lean();
      if (!event) throw new ApiError(404, "EVENT_NOT_FOUND", "That event no longer exists.");
    }

    const nextFields = input.fields ?? form.fields ?? [];
    const nextStatus = input.status ?? form.status;
    if (nextStatus === "published" && !nextFields.some((field) => isInputField(field.type))) {
      throw new ApiError(422, "EMPTY_FORM", "Add at least one field before publishing.");
    }

    const update: Record<string, unknown> = {};
    for (const key of ["eventId", "title", "slug", "status", "fields", "theme", "settings"] as const) {
      if (input[key] !== undefined) update[key] = input[key];
    }

    const updated = await FormModel.findByIdAndUpdate(
      id,
      { $set: update, $inc: { schemaVersion: 1 } },
      { returnDocument: "after" },
    ).lean();
    if (!updated) throw new ApiError(404, "NOT_FOUND", "That form could not be found.");
    await logAudit("form.updated", updated.slug, { form: String(updated._id), status: updated.status });
    return ok({ updated: true, status: updated.status });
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
    const form = await FormModel.findById(id).lean();
    if (!form) throw new ApiError(404, "NOT_FOUND", "That form could not be found.");

    await Promise.all([
      SubmissionModel.deleteMany({ formId: form._id }),
      CounterModel.deleteOne({ formId: form._id }),
      FormEventModel.deleteMany({ formId: form._id }),
      FormModel.deleteOne({ _id: form._id }),
    ]);
    await logAudit("form.deleted", form.slug, { form: String(form._id) });
    return ok({ deleted: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
