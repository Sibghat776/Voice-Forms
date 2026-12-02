import { connectDB } from "@/lib/db";
import { EventModel, FormModel, SubmissionModel } from "@/models";
import { ApiError, handleRouteError, logAudit, ok, parseJson, requireAdmin } from "@/lib/api";
import { formInputSchema, isInputField } from "@/lib/form-schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const denied = await requireAdmin(req);
    if (denied) return denied;
    await connectDB();

    const url = new URL(req.url);
    const eventId = url.searchParams.get("eventId");

    const forms = await FormModel.find(eventId ? { eventId } : {})
      .select("title slug status eventId fields settings createdAt updatedAt")
      .sort({ createdAt: -1 })
      .lean();
    const eventIds = [...new Set(forms.map((form) => String(form.eventId)))];
    const [events, counts] = await Promise.all([
      EventModel.find({ _id: { $in: eventIds } }).select("name slug").lean(),
      SubmissionModel.aggregate<{ _id: unknown; count: number }>([{ $group: { _id: "$formId", count: { $sum: 1 } } }]),
    ]);
    const eventMap = new Map(events.map((event) => [String(event._id), event]));
    const countMap = new Map(counts.map((row) => [String(row._id), row.count]));

    return ok(
      {
        forms: forms.map((form) => {
          const event = eventMap.get(String(form.eventId));
          return {
            id: String(form._id),
            title: form.title,
            slug: form.slug,
            status: form.status,
            eventId: String(form.eventId),
            eventName: event?.name ?? "—",
            fieldCount: (form.fields ?? []).length,
            responseCount: countMap.get(String(form._id)) ?? 0,
            maxSubmissions: form.settings?.maxSubmissions ?? null,
            createdAt: new Date(form.createdAt).toISOString(),
            updatedAt: new Date(form.updatedAt).toISOString(),
          };
        }),
        events: events.map((event) => ({ id: String(event._id), name: event.name })),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(req: Request) {
  try {
    const denied = await requireAdmin(req);
    if (denied) return denied;
    const input = await parseJson(req, formInputSchema);
    await connectDB();

    const event = await EventModel.findById(input.eventId).lean();
    if (!event) throw new ApiError(404, "EVENT_NOT_FOUND", "That event no longer exists.");

    const exists = await FormModel.findOne({ slug: input.slug }).lean();
    if (exists) throw new ApiError(409, "SLUG_TAKEN", "That public link is already in use. Choose a different slug.");

    if (input.status === "published" && !input.fields.some((field) => isInputField(field.type))) {
      throw new ApiError(422, "EMPTY_FORM", "Add at least one field before publishing.");
    }

    const form = await FormModel.create({
      eventId: input.eventId,
      title: input.title,
      slug: input.slug,
      status: input.status,
      schemaVersion: 1,
      fields: input.fields,
      theme: input.theme,
      settings: input.settings,
    });
    await logAudit("form.created", form.slug, { form: String(form._id), event: String(form.eventId) });
    return ok({ id: String(form._id), slug: form.slug }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
