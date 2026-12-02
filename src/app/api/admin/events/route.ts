import { connectDB } from "@/lib/db";
import { EventModel, FormModel, SubmissionModel } from "@/models";
import { ApiError, handleRouteError, logAudit, ok, parseJson, requireAdmin } from "@/lib/api";
import { eventInputSchema } from "@/lib/form-schema";
import { slugify } from "@/lib/form-schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const denied = await requireAdmin(req);
    if (denied) return denied;
    await connectDB();

    const [events, formCounts, submissionCounts] = await Promise.all([
      EventModel.find().sort({ createdAt: -1 }).lean(),
      FormModel.aggregate<{ _id: unknown; count: number; published: number }>([
        {
          $group: {
            _id: "$eventId",
            count: { $sum: 1 },
            published: { $sum: { $cond: [{ $eq: ["$status", "published"] }, 1, 0] } },
          },
        },
      ]),
      SubmissionModel.aggregate<{ _id: unknown; count: number }>([{ $group: { _id: "$eventId", count: { $sum: 1 } } }]),
    ]);

    const formMap = new Map(formCounts.map((row) => [String(row._id), row]));
    const submissionMap = new Map(submissionCounts.map((row) => [String(row._id), row.count]));

    return ok(
      {
        events: events.map((event) => ({
          id: String(event._id),
          name: event.name,
          slug: event.slug,
          description: event.description,
          status: event.status,
          startDate: event.startDate ? new Date(event.startDate).toISOString() : null,
          endDate: event.endDate ? new Date(event.endDate).toISOString() : null,
          formCount: formMap.get(String(event._id))?.count ?? 0,
          publishedForms: formMap.get(String(event._id))?.published ?? 0,
          responseCount: submissionMap.get(String(event._id)) ?? 0,
          createdAt: new Date(event.createdAt).toISOString(),
        })),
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
    const input = await parseJson(req, eventInputSchema);
    await connectDB();
    const slug = input.slug || slugify(input.name);

    const exists = await EventModel.findOne({ slug }).lean();
    if (exists) throw new ApiError(409, "SLUG_TAKEN", "An event already uses that slug.");

    const event = await EventModel.create({
      name: input.name,
      slug,
      description: input.description,
      status: input.status,
      startDate: input.startDate ? new Date(input.startDate) : null,
      endDate: input.endDate ? new Date(input.endDate) : null,
    });
    await logAudit("event.created", event.slug, { event: String(event._id) });
    return ok({ id: String(event._id) }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
