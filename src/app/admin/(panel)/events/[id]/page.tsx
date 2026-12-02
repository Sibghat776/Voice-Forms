import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, CalendarDays, FileText, Inbox, Plus } from "lucide-react";
import { connectDB } from "@/lib/db";
import { EventModel, FormModel, SubmissionModel } from "@/models";
import { objectIdSchema, type FormField } from "@/lib/form-schema";
import { formatDate } from "@/lib/utils";
import { Badge, EmptyState, PageHeader } from "@/components/ui/primitives";
import { EventDetailActions } from "@/components/admin/event-detail-actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Event" };

export default async function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!objectIdSchema.safeParse(id).success) notFound();
  await connectDB();

  const event = await EventModel.findById(id).lean();
  if (!event) notFound();

  const forms = await FormModel.find({ eventId: event._id }).select("title slug status fields settings createdAt").sort({ createdAt: -1 }).lean();
  const counts = await SubmissionModel.aggregate<{ _id: unknown; count: number }>([
    { $match: { eventId: event._id } },
    { $group: { _id: "$formId", count: { $sum: 1 } } },
  ]);
  const statusCounts = await SubmissionModel.aggregate<{ _id: string; count: number }>([
    { $match: { eventId: event._id } },
    { $group: { _id: "$status", count: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((row) => [String(row._id), row.count]));
  const totalResponses = counts.reduce((sum, row) => sum + row.count, 0);
  const statusMap = new Map(statusCounts.map((row) => [row._id, row.count]));

  return (
    <div>
      <Link href="/admin/events" className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--muted)] transition hover:text-teal-700">
        <ArrowLeft className="size-3.5" /> All events
      </Link>

      <PageHeader
        kicker={event.status === "archived" ? "Archived event" : "Active event"}
        title={event.name}
        description={event.description || "No description has been added for this event."}
        actions={
          <>
            <EventDetailActions
              event={{
                id: String(event._id),
                name: event.name,
                slug: event.slug,
                description: event.description,
                status: event.status,
                startDate: event.startDate ? new Date(event.startDate).toISOString() : null,
                endDate: event.endDate ? new Date(event.endDate).toISOString() : null,
                formCount: forms.length,
                publishedForms: forms.filter((form) => form.status === "published").length,
                responseCount: totalResponses,
                createdAt: new Date(event.createdAt).toISOString(),
              }}
            />
            <Link
              href={`/admin/forms/new?eventId=${String(event._id)}`}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800 dark:bg-teal-400 dark:text-teal-950"
            >
              <Plus className="size-4" /> New form
            </Link>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-xs text-[var(--muted)]">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="size-3.5" />
          {event.startDate ? formatDate(event.startDate, "d MMMM yyyy") : "No start date"}
          {event.endDate ? ` → ${formatDate(event.endDate, "d MMMM yyyy")}` : ""}
        </span>
        <span className="h-3 w-px bg-[var(--border)]" />
        <Badge tone={event.status === "active" ? "teal" : "neutral"}>{event.status}</Badge>
        <span className="h-3 w-px bg-[var(--border)]" />
        <span>
          Created {formatDate(event.createdAt, "d MMM yyyy")} · slug <code className="rounded bg-[var(--surface-muted)] px-1 py-0.5 text-[11px]">{event.slug}</code>
        </span>
      </div>

      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Forms", value: forms.length, icon: FileText },
          { label: "Responses", value: totalResponses, icon: Inbox },
          { label: "Confirmed", value: statusMap.get("confirmed") ?? 0, icon: FileText },
          { label: "Awaiting review", value: statusMap.get("new") ?? 0, icon: Inbox },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="surface flex items-center gap-3 p-4">
              <span className="flex size-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-400/10 dark:text-teal-300">
                <Icon className="size-4" />
              </span>
              <div>
                <p className="font-serif text-2xl leading-none">{stat.value}</p>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">{stat.label}</p>
              </div>
            </div>
          );
        })}
      </div>

      <section className="surface overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
          <h2 className="font-serif text-lg">Forms in this event</h2>
          <Link href="/admin/forms" className="text-[11px] font-semibold text-teal-700 hover:underline dark:text-teal-300">
            Manage all forms →
          </Link>
        </div>
        {forms.length === 0 ? (
          <div className="p-4">
            <EmptyState
              title="No forms in this event yet"
              description="Create the first registration form for this event. You can start blank or from the school registration template."
              action={
                <Link
                  href={`/admin/forms/new?eventId=${String(event._id)}`}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white"
                >
                  <Plus className="size-4" /> Create a form
                </Link>
              }
            />
          </div>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {forms.map((form) => (
              <li key={String(form._id)} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-semibold">{form.title}</p>
                    <Badge
                      tone={form.status === "published" ? "teal" : form.status === "closed" ? "crimson" : "neutral"}
                    >
                      {form.status}
                    </Badge>
                  </div>
                  <p className="mt-1 text-[11px] text-[var(--muted)]">
                    {countMap.get(String(form._id)) ?? 0} responses · {(form.fields as FormField[] | undefined)?.length ?? 0} fields · /f/{form.slug}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/f/${form.slug}`}
                    target="_blank"
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 text-[11px] font-semibold transition hover:border-teal-500"
                  >
                    Open <ArrowUpRight className="size-3" />
                  </Link>
                  <Link
                    href={`/admin/responses?formId=${String(form._id)}`}
                    className="inline-flex h-8 items-center rounded-lg border border-[var(--border)] px-2.5 text-[11px] font-semibold transition hover:border-teal-500"
                  >
                    Responses
                  </Link>
                  <Link
                    href={`/admin/forms/${String(form._id)}/edit`}
                    className="inline-flex h-8 items-center rounded-lg bg-teal-700 px-2.5 text-[11px] font-semibold text-white dark:bg-teal-400 dark:text-teal-950"
                  >
                    Edit form
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="mt-4 text-xs text-[var(--muted)]">
        Every response belongs to this event. Exporting the event report uses the selected form&apos;s columns; use the
        Exports page when you need a combined backup.
      </p>
    </div>
  );
}
