import type { QueryFilter } from "mongoose";
import { connectDB } from "@/lib/db";
import { EventModel, FormModel, SubmissionModel, type SubmissionDoc } from "@/models";
import { ApiError, escapeRegex, handleRouteError, ok, pageParams, requireAdmin } from "@/lib/api";
import { objectIdSchema, type FormField } from "@/lib/form-schema";
import { STATUSES, type SubmissionStatus } from "@/lib/config";
import { summarizeAnswers } from "@/lib/submissions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SORTS = {
  createdAt: { createdAt: -1 },
  oldest: { createdAt: 1 },
  refNo: { refNo: 1 },
  status: { status: 1, createdAt: -1 },
} as const;

export async function GET(req: Request) {
  try {
    const denied = await requireAdmin(req);
    if (denied) return denied;
    await connectDB();

    const url = new URL(req.url);
    const { page, limit, skip } = pageParams(url, 20, 100);
    const q = (url.searchParams.get("q") ?? "").trim().slice(0, 100);
    const formId = url.searchParams.get("formId");
    const eventId = url.searchParams.get("eventId");
    const status = url.searchParams.get("status");
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");
    const sortKey = (url.searchParams.get("sort") ?? "createdAt") as keyof typeof SORTS;

    const filter: QueryFilter<SubmissionDoc> = {};
    if (formId) {
      if (!objectIdSchema.safeParse(formId).success) throw new ApiError(400, "INVALID_ID", "Invalid form filter.");
      filter.formId = formId;
    }
    if (eventId) {
      if (!objectIdSchema.safeParse(eventId).success) throw new ApiError(400, "INVALID_ID", "Invalid event filter.");
      filter.eventId = eventId;
    }
    if (status && status !== "all") {
      if (!STATUSES.includes(status as SubmissionStatus)) throw new ApiError(400, "INVALID_STATUS", "Unknown status filter.");
      filter.status = status as SubmissionStatus;
    }
    if (from || to) {
      const range: Record<string, Date> = {};
      if (from) {
        const date = new Date(from);
        if (Number.isNaN(date.getTime())) throw new ApiError(400, "INVALID_DATE", "Invalid start date.");
        range.$gte = date;
      }
      if (to) {
        const date = new Date(to);
        if (Number.isNaN(date.getTime())) throw new ApiError(400, "INVALID_DATE", "Invalid end date.");
        date.setHours(23, 59, 59, 999);
        range.$lte = date;
      }
      filter.createdAt = range;
    }

    if (q) {
      const safe = new RegExp(escapeRegex(q), "i");
      const forms = await FormModel.find(formId ? { _id: formId } : {}).select("fields").limit(50).lean();
      const answerIds = new Set<string>();
      for (const form of forms) {
        for (const field of (form.fields ?? []) as FormField[]) {
          if (["short_text", "long_text", "phone", "email"].includes(field.type)) answerIds.add(field.id);
        }
      }
      const answerConditions = [...answerIds].slice(0, 40).map((id) => ({ [`answers.${id}`]: safe }));
      filter.$and = [{ $or: [{ refNo: safe }, { note: safe }, ...answerConditions] }];
    }

    const sort = SORTS[sortKey] ?? SORTS.createdAt;

    const [total, rows] = await Promise.all([
      SubmissionModel.countDocuments(filter),
      SubmissionModel.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    ]);

    const formIds = [...new Set(rows.map((row) => String(row.formId)))];
    const eventIds = [...new Set(rows.map((row) => String(row.eventId)))];
    const [forms, events] = await Promise.all([
      FormModel.find({ _id: { $in: formIds } }).select("title slug eventId fields").lean(),
      EventModel.find({ _id: { $in: eventIds } }).select("name").lean(),
    ]);
    const formMap = new Map(forms.map((form) => [String(form._id), form]));
    const eventMap = new Map(events.map((event) => [String(event._id), event]));

    return ok(
      {
        items: rows.map((row) => {
          const form = formMap.get(String(row.formId));
          const summary = summarizeAnswers((form?.fields ?? []) as FormField[], row.answers as Record<string, unknown>);
          return {
            id: String(row._id),
            refNo: row.refNo,
            status: row.status,
            note: row.note,
            createdAt: new Date(row.createdAt).toISOString(),
            formId: String(row.formId),
            formTitle: form?.title ?? "Form",
            formSlug: form?.slug ?? "",
            eventName: eventMap.get(String(row.eventId))?.name ?? "",
            school: summary.school,
            person: summary.person,
            phone: summary.phone,
            userAgentFamily: row.userAgentFamily,
          };
        }),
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
