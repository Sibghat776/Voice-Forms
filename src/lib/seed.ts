import { connectDB } from "./db";
import { CONVENTION_EVENT, CONVENTION_SLUG, conventionFields, conventionSettings, conventionTheme } from "./templates";
import { EventModel, FormModel, MetaModel } from "@/models";

const SEED_KEY = "seed.principals-convention-2026.v1";
const globalMemo = globalThis as unknown as { __voiceFormsSeeded?: boolean };

/**
 * Idempotent seed. Guarded by a meta flag so deleting the event or form in the
 * admin panel never causes them to be recreated on the next request.
 */
export async function ensureSeeded(): Promise<void> {
  if (globalMemo.__voiceFormsSeeded) return;
  await connectDB();

  const existing = await MetaModel.findOne({ key: SEED_KEY }).lean();
  if (existing) {
    globalMemo.__voiceFormsSeeded = true;
    return;
  }

  const event = await EventModel.findOneAndUpdate(
    { slug: CONVENTION_EVENT.slug },
    {
      $setOnInsert: {
        name: CONVENTION_EVENT.name,
        slug: CONVENTION_EVENT.slug,
        description: CONVENTION_EVENT.description,
        status: CONVENTION_EVENT.status,
        startDate: null,
        endDate: null,
        branding: { primary: "#0F5C5A", accent: "#D9A441" },
      },
    },
    { upsert: true, returnDocument: "after" },
  );

  await FormModel.findOneAndUpdate(
    { slug: CONVENTION_SLUG },
    {
      $setOnInsert: {
        eventId: event._id,
        title: "Principals' Convention 2026 — Registration",
        slug: CONVENTION_SLUG,
        status: "published",
        schemaVersion: 1,
        fields: conventionFields(),
        theme: conventionTheme(),
        settings: conventionSettings(),
      },
    },
    { upsert: true, returnDocument: "after" },
  );

  await MetaModel.updateOne(
    { key: SEED_KEY },
    { $setOnInsert: { key: SEED_KEY, value: { seededAt: new Date().toISOString() } } },
    { upsert: true },
  );

  globalMemo.__voiceFormsSeeded = true;
}
