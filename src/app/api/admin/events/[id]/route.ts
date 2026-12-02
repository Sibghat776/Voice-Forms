import { connectDB } from "@/lib/db";
import { EventModel, FormModel, SubmissionModel } from "@/models";
import { ApiError, handleRouteError, logAudit, ok, parseJson, requireAdmin } from "@/lib/api";
import { eventInputSchema, objectIdSchema } from "@/lib/form-schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function getId(params: Promise<{ id: string }>) {
  const { id } = await params;
  const parsed = objectIdSchema.safeParse(id);
  if (!parsed.success) throw new ApiError(400, "INVALID_ID", "That event identifier is not valid.");
  return id;
}

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const denied = await requireAdmin(req);
    if (denied) return denied;
    const id = await getId(params);
    await connectDB();
    const event = await EventModel.findById(id).lean();
    if (!event) throw new ApiError(404, "NOT_FOUND", "That event could not be found.");

    const [forms, responseCount] = await Promise.all([
      FormModel.find({ eventId: event._id }).select("title slug status createdAt fields settings").sort({ createdAt: -1 }).lean(),
      SubmissionModel.countDocuments({ eventId: event._id }),
    ]);
    const formIds = forms.map((form) => form._id);
    const counts = await SubmissionModel.aggregate<{ _id: unknown; count: number }>([
      { $match: { formId: { $in: formIds } } },
      { $group: { _id: "$formId", count: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.map((row) => [String(row._id), row.count]));

    return ok(
      {
        event: {
          id: String(event._id),
          name: event.name,
          slug: event.slug,
          description: event.description,
          status: event.status,
          startDate: event.startDate ? new Date(event.startDate).toISOString() : null,
          endDate: event.endDate ? new Date(event.endDate).toISOString() : null,
          createdAt: new Date(event.createdAt).toISOString(),
        },
        forms: forms.map((form) => ({
          id: String(form._id),
          title: form.title,
          slug: form.slug,
          status: form.status,
          fieldCount: (form.fields ?? []).length,
          maxSubmissions: form.settings?.maxSubmissions ?? null,
          responseCount: countMap.get(String(form._id)) ?? 0,
          createdAt: new Date(form.createdAt).toISOString(),
        })),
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
    const input = await parseJson(req, eventInputSchema.partial());
    await connectDB();

    const update: Record<string, unknown> = {};
    if (input.name !== undefined) update.name = input.name;
    if (input.slug !== undefined) {
      const exists = await EventModel.findOne({ slug: input.slug, _id: { $ne: id } }).lean();
      if (exists) throw new ApiError(409, "SLUG_TAKEN", "Another event already uses that slug.");
      update.slug = input.slug;
    }
    if (input.description !== undefined) update.description = input.description;
    if (input.status !== undefined) update.status = input.status;
    if (input.startDate !== undefined) update.startDate = input.startDate ? new Date(input.startDate) : null;
    if (input.endDate !== undefined) update.endDate = input.endDate ? new Date(input.endDate) : null;

    const event = await EventModel.findByIdAndUpdate(id, { $set: update }, { returnDocument: "after" }).lean();
    if (!event) throw new ApiError(404, "NOT_FOUND", "That event could not be found.");
    await logAudit("event.updated", event.slug, { event: String(event._id) });
    return ok({ updated: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
