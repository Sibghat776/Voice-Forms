import { connectDB } from "./db";
import { EventModel, FormModel, SubmissionModel } from "@/models";
import { ApiError, escapeRegex } from "./api";
import { STATUSES, type SubmissionStatus } from "./config";
import { objectIdSchema, type FormField } from "./form-schema";

export interface ExportBundle {
  submissions: {
    _id: unknown;
    refNo: string;
    createdAt: Date;
    status: string;
    note: string;
    answers: Record<string, unknown>;
    files: Record<string, string>;
    formId: unknown;
    eventId: unknown;
  }[];
  forms: {
    id: string;
    title: string;
    slug: string;
    fields: unknown;
    theme: unknown;
    settings: unknown;
  }[];
  eventName: string;
  eventId: string | null;
  formId: string | null;
}

export async function loadExportBundle(url: URL, limit = 5000): Promise<ExportBundle> {
  await connectDB();
  const rawIds = url.searchParams.get("ids");
  const formId = url.searchParams.get("formId");
  const eventId = url.searchParams.get("eventId");
  const status = url.searchParams.get("status");
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const q = (url.searchParams.get("q") ?? "").trim().slice(0, 100);

  if (formId && !objectIdSchema.safeParse(formId).success) throw new ApiError(400, "INVALID_ID", "Invalid form identifier.");
  if (eventId && !objectIdSchema.safeParse(eventId).success) throw new ApiError(400, "INVALID_ID", "Invalid event identifier.");

  const ids = rawIds
    ? rawIds
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean)
        .slice(0, 500)
    : [];
  for (const id of ids) {
    if (!objectIdSchema.safeParse(id).success) throw new ApiError(400, "INVALID_ID", "Invalid response identifier.");
  }

  const filter: Record<string, unknown> = {};
  if (ids.length > 0) filter._id = { $in: ids };
  if (formId) filter.formId = formId;
  if (eventId) filter.eventId = eventId;
  if (status && status !== "all") {
    if (!STATUSES.includes(status as SubmissionStatus)) throw new ApiError(400, "INVALID_STATUS", "Unknown status filter.");
    filter.status = status as SubmissionStatus;
  }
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
  if (Object.keys(range).length > 0) filter.createdAt = range;
  if (q) {
    const safe = new RegExp(escapeRegex(q), "i");
    const formDocs = await FormModel.find(formId ? { _id: formId } : {}).select("fields").limit(50).lean();
    const answerIds = new Set<string>();
    for (const form of formDocs) {
      for (const field of (form.fields ?? []) as FormField[]) {
        if (["short_text", "long_text", "phone", "email"].includes(field.type)) answerIds.add(field.id);
      }
    }
    const answerConditions = [...answerIds].slice(0, 40).map((id) => ({ [`answers.${id}`]: safe }));
    filter.$or = [{ refNo: safe }, ...answerConditions];
  }

  const submissions = await SubmissionModel.find(filter)
    .sort({ createdAt: 1 })
    .limit(limit)
    .select("refNo createdAt status note answers files formId eventId")
    .lean();

  const formIds = [...new Set(submissions.map((s) => String(s.formId)))];
  const forms = await FormModel.find(formIds.length ? { _id: { $in: formIds } } : {})
    .select("title slug fields theme settings eventId")
    .lean();

  let event: { name: string } | null = null;
  const eventIds = [...new Set(submissions.map((s) => String(s.eventId)))];
  if (eventIds.length > 0) {
    event = await EventModel.findById(eventIds[0]).select("name").lean();
  } else if (eventId) {
    event = await EventModel.findById(eventId).select("name").lean();
  }

  return {
    submissions: submissions.map((s) => ({
      _id: s._id,
      refNo: s.refNo,
      createdAt: new Date(s.createdAt),
      status: s.status,
      note: s.note,
      answers: s.answers as Record<string, unknown>,
      files: s.files as Record<string, string>,
      formId: s.formId,
      eventId: s.eventId,
    })),
    forms: forms.map((form) => ({
      id: String(form._id),
      title: form.title,
      slug: form.slug,
      fields: form.fields,
      theme: form.theme,
      settings: form.settings,
    })),
    eventName: event?.name ?? "Voice of Private Schools Association",
    eventId: eventId ?? (eventIds[0] ?? null),
    formId: formId ?? (formIds[0] ?? null),
  };
}
