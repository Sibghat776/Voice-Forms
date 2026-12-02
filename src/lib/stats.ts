import { connectDB } from "./db";
import { EventModel, FormEventModel, FormModel, SubmissionModel } from "@/models";
import { STATUSES, type SubmissionStatus } from "./config";
import type { FormField } from "./form-schema";
import { formatDate } from "./utils";

const TIMEZONE = "Asia/Karachi";
const STATS_TTL_MS = 30_000;
const statsCache = new Map<number, { at: number; data: DashboardStats }>();

/** Clears the short-lived dashboard cache after a write. */
export function clearStatsCache() {
  statsCache.clear();
}

export interface DashboardStats {
  totals: {
    events: number;
    forms: number;
    publishedForms: number;
    responses: number;
    today: number;
    week: number;
    month: number;
    completionRate: number;
    confirmedRate: number;
  };
  series: { date: string; label: string; count: number }[];
  byForm: { id: string; title: string; eventName: string; count: number }[];
  byStatus: { status: SubmissionStatus; count: number }[];
  funnel: { id: string; title: string; views: number; starts: number; submits: number }[];
  heatmap: { date: string; count: number }[];
  recent: {
    id: string;
    refNo: string;
    status: SubmissionStatus;
    createdAt: string;
    school: string;
    person: string;
    phone: string;
    formTitle: string;
    eventName: string;
  }[];
  bev: {
    id: string;
    name: string;
    slug: string;
    status: string;
    formCount: number;
    responseCount: number;
    cap: number | null;
  }[];
  organogram: {
    events: {
      id: string;
      name: string;
      status: string;
      forms: {
        id: string;
        title: string;
        status: string;
        responseCount: number;
        cap: number | null;
        statuses: Record<SubmissionStatus, number>;
      }[];
    }[];
  };
  rangeDays: number;
  generatedAt: string;
}

function dateKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

export async function getDashboardStats(rangeDays = 30): Promise<DashboardStats> {
  const days = [7, 30, 90].includes(rangeDays) ? rangeDays : 30;
  const cached = statsCache.get(days);
  if (cached && Date.now() - cached.at < STATS_TTL_MS) return cached.data;

  await connectDB();
  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const start7 = new Date(now.getTime() - 7 * 86_400_000);
  const start30 = new Date(now.getTime() - 30 * 86_400_000);
  const seriesStart = new Date(now.getTime() - (days - 1) * 86_400_000);
  seriesStart.setHours(0, 0, 0, 0);
  const heatStart = new Date(now.getTime() - 90 * 86_400_000);

  const [events, forms] = await Promise.all([
    EventModel.find().sort({ createdAt: 1 }).lean(),
    FormModel.find().select("_id title slug status eventId fields settings createdAt").lean(),
  ]);

  const formById = new Map(forms.map((form) => [String(form._id), form]));
  const eventById = new Map(events.map((event) => [String(event._id), event]));

  const [responses, today, week, month, confirmed, byStatusRaw, byFormRaw, comboRaw, funnelRaw, dailyRaw, heatRaw, recentRaw] =
    await Promise.all([
      SubmissionModel.countDocuments({}),
      SubmissionModel.countDocuments({ createdAt: { $gte: startOfToday } }),
      SubmissionModel.countDocuments({ createdAt: { $gte: start7 } }),
      SubmissionModel.countDocuments({ createdAt: { $gte: start30 } }),
      SubmissionModel.countDocuments({ status: "confirmed" }),
      SubmissionModel.aggregate<{ _id: SubmissionStatus; count: number }>([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      SubmissionModel.aggregate<{ _id: unknown; count: number }>([{ $group: { _id: "$formId", count: { $sum: 1 } } }]),
      SubmissionModel.aggregate<{ formId: unknown; status: SubmissionStatus; count: number }>([
        { $group: { _id: { formId: "$formId", status: "$status" }, count: { $sum: 1 } } },
        { $project: { formId: "$_id.formId", status: "$_id.status", count: 1, _id: 0 } },
      ]),
      FormEventModel.aggregate<{ formId: unknown; type: string; count: number }>([
        { $group: { _id: { formId: "$formId", type: "$type" }, count: { $sum: 1 } } },
        { $project: { formId: "$_id.formId", type: "$_id.type", count: 1, _id: 0 } },
      ]),
      SubmissionModel.aggregate<{ _id: string; count: number }>([
        { $match: { createdAt: { $gte: seriesStart, $lt: new Date(startOfToday.getTime() + 86_400_000) } } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: TIMEZONE } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      SubmissionModel.aggregate<{ _id: string; count: number }>([
        { $match: { createdAt: { $gte: heatStart } } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: TIMEZONE } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      SubmissionModel.find({}).sort({ createdAt: -1 }).limit(100).lean(),
    ]);

  const statusMap = new Map(byStatusRaw.map((row) => [row._id, row.count]));
  const byFormMap = new Map(byFormRaw.map((row) => [String(row._id), row.count]));
  const funnelMap = new Map<string, { views: number; starts: number; submits: number }>();
  for (const row of funnelRaw) {
    const key = String(row.formId);
    const entry = funnelMap.get(key) ?? { views: 0, starts: 0, submits: 0 };
    if (row.type === "view") entry.views += row.count;
    if (row.type === "start") entry.starts += row.count;
    if (row.type === "submit") entry.submits += row.count;
    funnelMap.set(key, entry);
  }

  const comboMap = new Map<string, Record<SubmissionStatus, number>>();
  for (const row of comboRaw) {
    const key = String(row.formId);
    const entry =
      comboMap.get(key) ?? ({ new: 0, reviewed: 0, confirmed: 0, rejected: 0 } as Record<SubmissionStatus, number>);
    entry[row.status] = row.count;
    comboMap.set(key, entry);
  }

  const dayCounts = new Map(dailyRaw.map((row) => [row._id, row.count]));
  const series: DashboardStats["series"] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const date = new Date(now.getTime() - i * 86_400_000);
    const key = dateKey(date);
    series.push({
      date: key,
      label: formatDate(date, "d MMM"),
      count: dayCounts.get(key) ?? 0,
    });
  }

  const totalsFunnel = { views: 0, starts: 0, submits: 0 };
  for (const entry of funnelMap.values()) {
    totalsFunnel.views += entry.views;
    totalsFunnel.starts += entry.starts;
    totalsFunnel.submits += entry.submits;
  }
  const completionRate = totalsFunnel.views > 0 ? Math.min(100, Math.round((totalsFunnel.submits / totalsFunnel.views) * 100)) : 0;

  const bev = events.map((event) => {
    const eventForms = forms.filter((form) => String(form.eventId) === String(event._id));
    const responseCount = eventForms.reduce((sum, form) => sum + (byFormMap.get(String(form._id)) ?? 0), 0);
    const caps = eventForms.map((form) => form.settings?.maxSubmissions).filter((cap): cap is number => typeof cap === "number");
    return {
      id: String(event._id),
      name: event.name,
      slug: event.slug,
      status: event.status,
      formCount: eventForms.length,
      responseCount,
      cap: caps.length ? caps.reduce((a, b) => a + b, 0) : null,
    };
  });

  const recent = recentRaw.slice(0, 8).map((submission) => {
    const form = formById.get(String(submission.formId));
    const fields = (form?.fields ?? []) as FormField[];
    const schoolField = fields.find((field) => /school/i.test(field.label));
    const personField = fields.find((field) => /person 1|principal|full name/i.test(field.label));
    const phoneField = fields.find((field) => field.type === "phone");
    const answers = submission.answers as Record<string, unknown>;
    return {
      id: String(submission._id),
      refNo: submission.refNo,
      status: submission.status,
      createdAt: new Date(submission.createdAt).toISOString(),
      school: String(schoolField ? (answers[schoolField.id] ?? "") : ""),
      person: String(personField ? (answers[personField.id] ?? "") : ""),
      phone: String(phoneField ? (answers[phoneField.id] ?? "") : ""),
      formTitle: form?.title ?? "Form",
      eventName: eventById.get(String(submission.eventId))?.name ?? "",
    };
  });

  const topSchoolCounts = new Map<string, number>();
  for (const submission of recentRaw) {
    const form = formById.get(String(submission.formId));
    const field = ((form?.fields ?? []) as FormField[]).find((entry) => /school/i.test(entry.label));
    if (!field) continue;
    const value = String((submission.answers as Record<string, unknown>)[field.id] ?? "").trim();
    if (!value) continue;
    topSchoolCounts.set(value, (topSchoolCounts.get(value) ?? 0) + 1);
  }

  const organogram = {
    events: events.map((event) => ({
      id: String(event._id),
      name: event.name,
      status: event.status,
      forms: forms
        .filter((form) => String(form.eventId) === String(event._id))
        .map((form) => ({
          id: String(form._id),
          title: form.title,
          status: form.status,
          responseCount: byFormMap.get(String(form._id)) ?? 0,
          cap: form.settings?.maxSubmissions ?? null,
          statuses: comboMap.get(String(form._id)) ?? { new: 0, reviewed: 0, confirmed: 0, rejected: 0 },
        })),
    })),
  };

  const result: DashboardStats = {
    totals: {
      events: events.length,
      forms: forms.length,
      publishedForms: forms.filter((form) => form.status === "published").length,
      responses,
      today,
      week,
      month,
      completionRate,
      confirmedRate: responses > 0 ? Math.round((confirmed / responses) * 100) : 0,
    },
    series,
    byForm: forms
      .map((form) => ({
        id: String(form._id),
        title: form.title,
        eventName: eventById.get(String(form.eventId))?.name ?? "",
        count: byFormMap.get(String(form._id)) ?? 0,
      }))
      .sort((a, b) => b.count - a.count),
    byStatus: STATUSES.map((status) => ({ status, count: statusMap.get(status) ?? 0 })),
    funnel: forms
      .map((form) => {
        const entry = funnelMap.get(String(form._id)) ?? { views: 0, starts: 0, submits: byFormMap.get(String(form._id)) ?? 0 };
        return {
          id: String(form._id),
          title: form.title,
          views: entry.views,
          starts: entry.starts,
          submits: Math.max(entry.submits, byFormMap.get(String(form._id)) ?? 0),
        };
      })
      .sort((a, b) => b.views - a.views)
      .slice(0, 8),
    heatmap: (() => {
      const map = new Map(heatRaw.map((row) => [row._id, row.count]));
      const out: { date: string; count: number }[] = [];
      for (let i = 89; i >= 0; i -= 1) {
        const date = new Date(now.getTime() - i * 86_400_000);
        const key = dateKey(date);
        out.push({ date: key, count: map.get(key) ?? 0 });
      }
      return out;
    })(),
    recent,
    bev,
    organogram,
    rangeDays: days,
    generatedAt: new Date().toISOString(),
  };
  statsCache.set(days, { at: Date.now(), data: result });
  return result;
}
