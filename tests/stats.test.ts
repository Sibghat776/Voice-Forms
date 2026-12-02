import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { connectDB, disconnectDB } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";
import { clearStatsCache, getDashboardStats } from "@/lib/stats";
import { getAnalytics } from "@/lib/analytics";
import { EventModel, FormEventModel, FormModel, SubmissionModel } from "@/models";

let mongo: MongoMemoryServer;
const globalMemo = globalThis as unknown as { __voiceFormsSeeded?: boolean };

async function createForm(eventId: mongoose.Types.ObjectId) {
  return FormModel.create({
    eventId,
    title: "Test registration",
    slug: `test-registration-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    status: "published",
    fields: [
      { id: "school_name", type: "short_text", label: "School's Name", required: true },
      { id: "contact_no", type: "phone", label: "Contact No.", required: true },
      { id: "designation", type: "designation", label: "Designation", required: false, options: [] },
    ],
    settings: { refPrefix: "TST", uniqueFields: ["contact_no"] },
    theme: { title: "Test", subtitle: "" },
  });
}

describe("dashboard statistics and analytics", () => {
  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    process.env.MONGODB_URI = mongo.getUri();
    await connectDB();
    await SubmissionModel.syncIndexes();
  });

  beforeEach(() => {
    clearStatsCache();
  });

  afterAll(async () => {
    await disconnectDB();
    await mongo.stop();
  });

  it("returns a complete, zeroed dashboard for an empty database", async () => {
    globalMemo.__voiceFormsSeeded = false;
    const stats = await getDashboardStats(30);
    expect(stats.totals.responses).toBe(0);
    expect(stats.totals.today).toBe(0);
    expect(stats.series).toHaveLength(30);
    expect(stats.series.every((point) => point.count === 0)).toBe(true);
    expect(stats.byStatus.map((entry) => entry.status)).toEqual(["new", "reviewed", "confirmed", "rejected"]);
    expect(stats.recent).toEqual([]);
    expect(stats.heatmap).toHaveLength(90);
  });

  it("works when the seeded event has a form but no responses", async () => {
    globalMemo.__voiceFormsSeeded = false;
    await ensureSeeded();
    const stats = await getDashboardStats(7);
    expect(stats.totals.events).toBe(1);
    expect(stats.totals.forms).toBe(1);
    expect(stats.totals.publishedForms).toBe(1);
    expect(stats.totals.responses).toBe(0);
    expect(stats.funnel).toHaveLength(1);
    expect(stats.funnel[0].views).toBe(0);
    expect(stats.organogram.events[0].forms).toHaveLength(1);
    expect(stats.organogram.events[0].forms[0].statuses).toEqual({ new: 0, reviewed: 0, confirmed: 0, rejected: 0 });
  });

  it("counts responses across days for range 7, 30 and 90", async () => {
    const event = await EventModel.findOne({}).lean();
    expect(event).not.toBeNull();
    const form = await createForm(event!._id as mongoose.Types.ObjectId);
    const now = new Date();

    const rows = [
      { daysAgo: 0, status: "new" },
      { daysAgo: 0, status: "confirmed" },
      { daysAgo: 1, status: "reviewed" },
      { daysAgo: 5, status: "new" },
      { daysAgo: 20, status: "confirmed" },
      { daysAgo: 60, status: "rejected" },
    ];
    await SubmissionModel.insertMany(
      rows.map((row, index) => ({
        eventId: form.eventId,
        formId: form._id,
        refNo: `TST-${String(index + 1).padStart(4, "0")}`,
        answers: { school_name: `School ${index + 1}`, contact_no: `92300123456${index}` },
        status: row.status,
        createdAt: new Date(now.getTime() - row.daysAgo * 86_400_000),
        updatedAt: new Date(now.getTime() - row.daysAgo * 86_400_000),
      })),
    );

    const seven = await getDashboardStats(7);
    expect(seven.rangeDays).toBe(7);
    expect(seven.totals.responses).toBe(6);
    expect(seven.series).toHaveLength(7);
    expect(seven.series.reduce((sum, point) => sum + point.count, 0)).toBe(4);
    expect(seven.totals.today).toBe(2);
    expect(seven.totals.week).toBe(4);
    expect(seven.byStatus.find((entry) => entry.status === "confirmed")?.count).toBe(2);
    expect(seven.recent).toHaveLength(6);
    expect(seven.recent[0]).toHaveProperty("school");
    expect(seven.organogram.events[0].forms.find((entry) => String(entry.id) === String(form._id))?.responseCount).toBe(6);

    const thirty = await getDashboardStats(30);
    expect(thirty.series).toHaveLength(30);
    expect(thirty.series.reduce((sum, point) => sum + point.count, 0)).toBe(5);

    const ninety = await getDashboardStats(90);
    expect(ninety.series).toHaveLength(90);
    expect(ninety.series.reduce((sum, point) => sum + point.count, 0)).toBe(6);
  });

  it("returns analytics for the seeded form and its funnel data", async () => {
    const form = await FormModel.findOne({ slug: "principals-convention-2026" }).lean();
    expect(form).not.toBeNull();
    await FormEventModel.create([
      { formId: form!._id, type: "view" },
      { formId: form!._id, type: "view" },
      { formId: form!._id, type: "start" },
      { formId: form!._id, type: "submit" },
    ]);

    const data = await getAnalytics(String(form!._id));
    expect(data.form?.slug).toBe("principals-convention-2026");
    expect(data.funnel.views).toBe(2);
    expect(data.funnel.starts).toBe(1);
    expect(data.funnel.submits).toBe(1);
    expect(data.byStatus).toHaveLength(4);
    expect(Array.isArray(data.fields)).toBe(true);
  });

  it("rejects an invalid analytics form identifier", async () => {
    await expect(getAnalytics("not-an-object-id")).rejects.toMatchObject({ status: 400 });
  });
});
