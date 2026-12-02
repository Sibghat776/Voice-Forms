import { connectDB } from "./db";
import { EventModel, FormEventModel, FormModel, SubmissionModel } from "@/models";
import { STATUSES, type SubmissionStatus } from "./config";
import { objectIdSchema, type FormField } from "./form-schema";
import { ApiError } from "./api";

const CHOICE_TYPES = ["select", "radio", "designation", "checkboxes", "yesno", "rating"];

export interface AnalyticsField {
  fieldId: string;
  label: string;
  type: string;
  answered: number;
  completion: number;
  options: { label: string; value: string; count: number }[];
  values: { value: string; count: number }[];
}

export interface AnalyticsData {
  forms: { id: string; title: string; slug: string }[];
  form: { id: string; title: string; slug: string; eventName: string } | null;
  total: number;
  byStatus: { status: SubmissionStatus; count: number }[];
  byDay: { date: string; count: number }[];
  peakHours: { hour: number; count: number }[];
  devices: { name: string; count: number }[];
  fields: AnalyticsField[];
  funnel: { views: number; starts: number; submits: number };
}

export async function getAnalytics(requestedFormId?: string | null): Promise<AnalyticsData> {
  await connectDB();
  if (requestedFormId && !objectIdSchema.safeParse(requestedFormId).success) {
    throw new ApiError(400, "INVALID_ID", "Invalid form identifier.");
  }

  const forms = await FormModel.find().select("title slug eventId fields").sort({ createdAt: -1 }).lean();
  if (forms.length === 0) {
    return {
      forms: [],
      form: null,
      total: 0,
      byStatus: STATUSES.map((status) => ({ status, count: 0 })),
      byDay: [],
      peakHours: [],
      devices: [],
      fields: [],
      funnel: { views: 0, starts: 0, submits: 0 },
    };
  }

  const form = forms.find((entry) => String(entry._id) === requestedFormId) ?? forms[0];
  const event = await EventModel.findById(form.eventId).select("name").lean();
  const fields = (form.fields ?? []) as FormField[];
  const ninetyDaysAgo = new Date(Date.now() - 89 * 86_400_000);

  const textFields = fields
    .filter((field) => ["short_text", "long_text", "phone", "email"].includes(field.type))
    .slice(0, 12);
  const choiceFields = fields.filter((field) => CHOICE_TYPES.includes(field.type)).slice(0, 10);

  const [total, byStatusRaw, byDayRaw, peakRaw, devicesRaw, funnelRaw, ...completions] = await Promise.all([
    SubmissionModel.countDocuments({ formId: form._id }),
    SubmissionModel.aggregate<{ _id: string; count: number }>([
      { $match: { formId: form._id } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    SubmissionModel.aggregate<{ _id: string; count: number }>([
      { $match: { formId: form._id, createdAt: { $gte: ninetyDaysAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "Asia/Karachi" } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    SubmissionModel.aggregate<{ _id: number; count: number }>([
      { $match: { formId: form._id } },
      { $group: { _id: { $hour: { date: "$createdAt", timezone: "Asia/Karachi" } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    SubmissionModel.aggregate<{ _id: string; count: number }>([
      { $match: { formId: form._id } },
      { $group: { _id: "$userAgentFamily", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    FormEventModel.aggregate<{ _id: string; count: number }>([
      { $match: { formId: form._id } },
      { $group: { _id: "$type", count: { $sum: 1 } } },
    ]),
    ...textFields.map((field) =>
      SubmissionModel.countDocuments({
        formId: form._id,
        [`answers.${field.id}`]: { $exists: true, $nin: ["", null] },
      }),
    ),
  ]);

  const countMap = new Map(byStatusRaw.map((row) => [row._id, row.count]));
  const dayMap = new Map(byDayRaw.map((row) => [row._id, row.count]));
  const byDay: { date: string; count: number }[] = [];
  for (let i = 89; i >= 0; i -= 1) {
    const date = new Date(Date.now() - i * 86_400_000);
    const key = date.toISOString().slice(0, 10);
    byDay.push({ date: key, count: dayMap.get(key) ?? 0 });
  }

  const peakMap = new Map(peakRaw.map((row) => [row._id, row.count]));
  const peakHours = Array.from({ length: 24 }).map((_, hour) => ({ hour, count: peakMap.get(hour) ?? 0 }));

  const funnelCounts = new Map(funnelRaw.map((row) => [row._id, row.count]));
  const funnel = {
    views: funnelCounts.get("view") ?? 0,
    starts: funnelCounts.get("start") ?? 0,
    submits: funnelCounts.get("submit") ?? total,
  };

  const completionByField = new Map(textFields.map((field, index) => [field.id, completions[index] ?? 0]));

  const breakdowns = await Promise.all(
    choiceFields.map(async (field) => {
      const rows = await SubmissionModel.aggregate<{ _id: unknown; count: number }>([
        { $match: { formId: form._id } },
        { $project: { value: `$answers.${field.id}` } },
        { $match: { value: { $exists: true, $nin: ["", null] } } },
        { $unwind: "$value" },
        { $group: { _id: "$value", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 12 },
      ]);
      return {
        fieldId: field.id,
        label: field.label,
        type: field.type,
        options: (field.options ?? []).map((option) => {
          const found = rows.find((row) => String(row._id) === option.value);
          return { label: option.label, value: option.value, count: found?.count ?? 0 };
        }),
        values: rows.map((row) => ({ value: String(row._id), count: row.count })),
      };
    }),
  );

  const fieldStats: AnalyticsField[] = [
    ...choiceFields.map((field) => {
      const breakdown = breakdowns.find((entry) => entry.fieldId === field.id);
      const answered = (breakdown?.values ?? []).reduce((sum, entry) => sum + entry.count, 0);
      return {
        fieldId: field.id,
        label: field.label,
        type: field.type,
        answered,
        completion: total > 0 ? Math.round((answered / total) * 100) : 0,
        options: breakdown?.options ?? [],
        values: breakdown?.values ?? [],
      };
    }),
    ...textFields.map((field) => ({
      fieldId: field.id,
      label: field.label,
      type: field.type,
      answered: completionByField.get(field.id) ?? 0,
      completion: total > 0 ? Math.round(((completionByField.get(field.id) ?? 0) / total) * 100) : 0,
      options: [],
      values: [],
    })),
  ];

  return {
    forms: forms.map((entry) => ({ id: String(entry._id), title: entry.title, slug: entry.slug })),
    form: {
      id: String(form._id),
      title: form.title,
      slug: form.slug,
      eventName: event?.name ?? "",
    },
    total,
    byStatus: STATUSES.map((status) => ({ status, count: countMap.get(status) ?? 0 })),
    byDay,
    peakHours,
    devices: devicesRaw.map((row) => ({ name: row._id || "unknown", count: row.count })),
    fields: fieldStats,
    funnel,
  };
}
