import type { Metadata } from "next";
import Link from "next/link";
import { connectDB } from "@/lib/db";
import { EventModel } from "@/models";
import { blankDoc, withTemplate } from "@/lib/builder";
import { formTemplates } from "@/lib/templates";
import { FormBuilder } from "@/components/admin/builder/builder";
import { EmptyState, PageHeader } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "New form" };

export default async function NewFormPage({
  searchParams,
}: {
  searchParams: Promise<{ eventId?: string; template?: string }>;
}) {
  const { eventId, template } = await searchParams;
  let events: { id: string; name: string }[] = [];
  try {
    await connectDB();
    const rows = await EventModel.find().select("name").sort({ createdAt: -1 }).lean();
    events = rows.map((event) => ({ id: String(event._id), name: event.name }));
  } catch {
    events = [];
  }

  if (events.length === 0) {
    return (
      <div>
        <PageHeader kicker="Form maker" title="Create a form" description="An event is needed before a form can be saved." />
        <EmptyState
          title="Create an event first"
          description="Forms live inside events. Create an event such as the Principals' Convention, then return here to design its form."
          action={
            <Link href="/admin/events" className="inline-flex h-10 items-center rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white">
              Go to events
            </Link>
          }
        />
      </div>
    );
  }

  let initial = blankDoc(events, eventId);
  if (template) {
    const found = formTemplates().find((entry) => entry.id === template);
    if (found) initial = withTemplate(initial, found);
  }

  return <FormBuilder events={events} initial={initial} isNew />;
}
