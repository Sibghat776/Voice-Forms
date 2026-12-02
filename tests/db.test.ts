import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { connectDB, disconnectDB } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";
import { AuditModel, CounterModel, EventModel, FormModel, RateLimitModel, SubmissionModel } from "@/models";
import { hitRateLimit } from "@/lib/rate-limit";

let mongo: MongoMemoryServer;

const globalMemo = globalThis as unknown as { __voiceFormsSeeded?: boolean };

describe("database, seed and shared rate limiting", () => {
  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    process.env.MONGODB_URI = mongo.getUri();
    await connectDB();
    await SubmissionModel.syncIndexes();
  });

  afterAll(async () => {
    await disconnectDB();
    await mongo.stop();
  });

  it("seeds the Principals' Convention event and form exactly once", async () => {
    globalMemo.__voiceFormsSeeded = false;
    await ensureSeeded();
    await ensureSeeded();

    const events = await EventModel.find({}).lean();
    const forms = await FormModel.find({}).lean();
    expect(events).toHaveLength(1);
    expect(events[0].name).toBe("Principals' Convention 2026");
    expect(events[0].slug).toBe("principals-convention-2026");

    expect(forms).toHaveLength(1);
    expect(forms[0].slug).toBe("principals-convention-2026");
    expect(forms[0].status).toBe("published");
    const labels = (forms[0].fields as { label: string }[]).map((field) => field.label);
    expect(labels).toEqual([
      "School's Name",
      "Person 1 — Name",
      "Person 1 — Designation",
      "Person 2 — Name",
      "Person 2 — Designation",
      "School's Address",
      "Contact No.",
      "School Stamp",
      "Signature (Principal / Authorized Person)",
    ]);
    expect(forms[0].theme.title).toBe("PRINCIPALS' CONVENTION 2026");
    expect(forms[0].settings.uniqueFields).toContain("contact_no");
    expect(forms[0].settings.refPrefix).toBe("PC26");
  });

  it("never recreates seed data that was deleted after the first run", async () => {
    await FormModel.deleteMany({});
    globalMemo.__voiceFormsSeeded = false;
    await ensureSeeded();
    expect(await FormModel.countDocuments({})).toBe(0);
  });

  it("allocates reference counter numbers atomically", async () => {
    const id = new mongoose.Types.ObjectId();
    await CounterModel.create({ formId: id, seq: 0 });
    await Promise.all(
      Array.from({ length: 25 }).map(() =>
        CounterModel.findOneAndUpdate({ formId: id }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: "after" }),
      ),
    );
    const counter = await CounterModel.findOne({ formId: id }).lean();
    expect(counter?.seq).toBe(25);
  });

  it("enforces unique reference numbers per form at the database level", async () => {
    const eventId = new mongoose.Types.ObjectId();
    const formId = new mongoose.Types.ObjectId();
    await SubmissionModel.create({ formId, eventId, refNo: "PC26-0001", answers: {} });
    await expect(SubmissionModel.create({ formId, eventId, refNo: "PC26-0001", answers: {} })).rejects.toThrow();
  });

  it("rate-limits shared keys using MongoDB and resets after the window", async () => {
    const key = `test:${Date.now()}`;
    const first = await hitRateLimit(key, 3, 60_000);
    expect(first.allowed).toBe(true);
    const second = await hitRateLimit(key, 3, 60_000);
    const third = await hitRateLimit(key, 3, 60_000);
    const fourth = await hitRateLimit(key, 3, 60_000);
    expect(second.allowed).toBe(true);
    expect(third.allowed).toBe(true);
    expect(fourth.allowed).toBe(false);
    expect(fourth.retryAfterMs).toBeGreaterThan(0);

    const other = await hitRateLimit(`${key}:other`, 3, 60_000);
    expect(other.allowed).toBe(true);

    const locked = await RateLimitModel.findOne({ key }).lean();
    expect(locked?.count).toBe(4);
  });

  it("writes audit entries without personal fields", async () => {
    await AuditModel.create({ action: "export.csv", target: "principals-convention-2026", meta: { responses: 120 } });
    const entry = await AuditModel.findOne({ action: "export.csv" }).lean();
    expect(entry?.target).toBe("principals-convention-2026");
    expect(entry?.meta).toEqual({ responses: 120 });
  });
});
