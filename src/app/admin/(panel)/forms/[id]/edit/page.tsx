import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connectDB } from "@/lib/db";
import { EventModel, FormModel } from "@/models";
import { objectIdSchema, defaultSettings, defaultTheme, type FormField, type FormSettings, type FormTheme } from "@/lib/form-schema";
import type { BuilderDoc } from "@/lib/builder";
import { FormBuilder } from "@/components/admin/builder/builder";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Edit form" };

export default async function EditFormPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!objectIdSchema.safeParse(id).success) notFound();
  await connectDB();

  const form = await FormModel.findById(id).lean();
  if (!form) notFound();

  const eventRows = await EventModel.find().select("name").sort({ createdAt: -1 }).lean();
  const events = eventRows.map((event) => ({ id: String(event._id), name: event.name }));
  if (!events.some((event) => event.id === String(form.eventId))) {
    const event = await EventModel.findById(form.eventId).select("name").lean();
    if (event) events.unshift({ id: String(event._id), name: event.name });
  }

  const initial: BuilderDoc = {
    id: String(form._id),
    eventId: String(form.eventId),
    title: form.title,
    slug: form.slug,
    status: form.status,
    fields: (form.fields ?? []) as FormField[],
    theme: { ...defaultTheme(), ...(form.theme as FormTheme) },
    settings: { ...defaultSettings(), ...(form.settings as FormSettings) },
  };

  return <FormBuilder events={events} initial={initial} isNew={false} />;
}
