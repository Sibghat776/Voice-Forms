"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Archive, ArrowUpRight, CalendarDays, FileText, Inbox, Loader2, Pencil, Plus } from "lucide-react";
import { Badge, Button, EmptyState, Field, Input, PageHeader, Skeleton, Textarea } from "@/components/ui/primitives";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { formatDate, cn } from "@/lib/utils";
import { slugify } from "@/lib/form-schema";

interface EventItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  status: "active" | "archived";
  startDate: string | null;
  endDate: string | null;
  formCount: number;
  publishedForms: number;
  responseCount: number;
  createdAt: string;
}

type EventDraft = {
  name: string;
  slug: string;
  description: string;
  startDate: string;
  endDate: string;
  status: "active" | "archived";
};

const emptyForm: EventDraft = { name: "", slug: "", description: "", startDate: "", endDate: "", status: "active" };

export function EventFormDialog({
  open,
  onClose,
  onSaved,
  event,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  event?: EventItem | null;
}) {
  const { toast } = useToast();
  const [values, setValues] = useState<EventDraft>(emptyForm);
  const [slugTouched, setSlugTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (open) {
      setValues(
        event
          ? {
              name: event.name,
              slug: event.slug,
              description: event.description ?? "",
              startDate: event.startDate ? event.startDate.slice(0, 10) : "",
              endDate: event.endDate ? event.endDate.slice(0, 10) : "",
              status: event.status,
            }
          : emptyForm,
      );
      setSlugTouched(Boolean(event));
      setErrors({});
    }
  }, [open, event]);

  const submit = async () => {
    setBusy(true);
    setErrors({});
    try {
      const response = await fetch(event ? `/api/admin/events/${event.id}` : "/api/admin/events", {
        method: event ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: values.name.trim(),
          slug: values.slug.trim() || slugify(values.name),
          description: values.description.trim(),
          startDate: values.startDate || null,
          endDate: values.endDate || null,
          status: values.status,
        }),
      });
      const payload = (await response.json()) as
        | { ok: true }
        | { ok: false; error: { message: string; details?: Record<string, string> } };
      if (!response.ok || !payload.ok) {
        if (!payload.ok && payload.error.details) setErrors(payload.error.details);
        toast(!payload.ok ? payload.error.message : "Could not save the event.", "error");
        setBusy(false);
        return;
      }
      toast(event ? "Event updated." : "Event created.", "success");
      onSaved();
      onClose();
    } catch {
      toast("Could not reach the server.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={event ? "Edit event" : "New event"}
      description="Events group forms — for example the Principals' Convention or a speech competition."
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => void submit()} loading={busy} disabled={!values.name.trim()}>
            {event ? "Save changes" : "Create event"}
          </Button>
        </>
      }
    >
      <div className="space-y-3.5">
        <Field label="Event name" htmlFor="event-name" required error={errors.name}>
          <Input
            id="event-name"
            value={values.name}
            onChange={(changeEvent) => {
              const name = changeEvent.target.value;
              setValues((current) => ({ ...current, name, slug: slugTouched ? current.slug : slugify(name) }));
            }}
            placeholder="Principals' Convention 2026"
            aria-invalid={Boolean(errors.name)}
          />
        </Field>
        <Field label="Public slug" htmlFor="event-slug" hint="Used for the event's public page: /f/… forms live under it." error={errors.slug}>
          <Input
            id="event-slug"
            value={values.slug}
            onChange={(changeEvent) => {
              setSlugTouched(true);
              setValues((current) => ({ ...current, slug: slugify(changeEvent.target.value) }));
            }}
            placeholder="principals-convention-2026"
          />
        </Field>
        <Field label="Description" htmlFor="event-description" error={errors.description}>
          <Textarea
            id="event-description"
            rows={3}
            value={values.description}
            onChange={(changeEvent) => setValues((current) => ({ ...current, description: changeEvent.target.value }))}
            placeholder="A short description for the event list."
          />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Start date" htmlFor="event-start">
            <Input
              id="event-start"
              type="date"
              value={values.startDate}
              onChange={(changeEvent) => setValues((current) => ({ ...current, startDate: changeEvent.target.value }))}
            />
          </Field>
          <Field label="End date" htmlFor="event-end">
            <Input
              id="event-end"
              type="date"
              value={values.endDate}
              onChange={(changeEvent) => setValues((current) => ({ ...current, endDate: changeEvent.target.value }))}
            />
          </Field>
        </div>
        <Field label="Status" htmlFor="event-status">
          <select
            id="event-status"
            value={values.status}
            onChange={(changeEvent) =>
              setValues((current) => ({ ...current, status: changeEvent.target.value as "active" | "archived" }))
            }
            className="h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-sm"
          >
            <option value="active">Active</option>
            <option value="archived">Archived</option>
          </select>
        </Field>
      </div>
    </Dialog>
  );
}

export function EventsManager() {
  const { toast } = useToast();
  const [events, setEvents] = useState<EventItem[] | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<EventItem | null>(null);
  const [archiving, setArchiving] = useState<EventItem | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/events", { cache: "no-store" });
      const payload = (await response.json()) as { ok: true; data: { events: EventItem[] } } | { ok: false; error: { message: string } };
      if (!response.ok || !payload.ok) throw new Error(!payload.ok ? payload.error.message : "Could not load events.");
      setEvents(payload.data.events);
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not load events.", "error");
      setEvents([]);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const archive = async () => {
    if (!archiving) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/events/${archiving.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: archiving.status === "archived" ? "active" : "archived" }),
      });
      if (!response.ok) throw new Error("Could not update the event.");
      toast(archiving.status === "archived" ? "Event restored." : "Event archived.", "success");
      setArchiving(null);
      await load();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not update the event.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        kicker="Programme"
        title="Events"
        description="Every convention, ceremony and competition. Forms live inside events, so the archive grows cleanly year after year."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
            icon={<Plus className="size-4" />}
          >
            New event
          </Button>
        }
      />

      {events === null ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-[168px]" />
          ))}
        </div>
      ) : events.length === 0 ? (
        <EmptyState
          title="No events yet"
          description="Create your first event, then add the registration form inside it."
          action={
            <Button
              onClick={() => {
                setEditing(null);
                setDialogOpen(true);
              }}
              icon={<Plus className="size-4" />}
            >
              Create an event
            </Button>
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {events.map((event) => (
            <article
              key={event.id}
              className={cn(
                "surface group relative flex flex-col p-4 transition hover:border-teal-400 hover:shadow-[var(--shadow-lifted)]",
                event.status === "archived" && "opacity-70",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="flex size-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-400/10 dark:text-teal-300">
                  <CalendarDays className="size-4" />
                </span>
                <Badge tone={event.status === "active" ? "teal" : "neutral"}>{event.status}</Badge>
              </div>

              <Link href={`/admin/events/${event.id}`} className="mt-3 block">
                <h2 className="font-serif text-lg leading-snug text-[var(--foreground)] group-hover:text-teal-800 dark:group-hover:text-teal-200">
                  {event.name}
                </h2>
                <p className="mt-1 line-clamp-2 min-h-[32px] text-xs leading-relaxed text-[var(--muted)]">
                  {event.description || "No description yet."}
                </p>
              </Link>

              <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-[var(--muted)]">
                <span className="inline-flex items-center gap-1">
                  <FileText className="size-3.5" /> {event.formCount} forms
                </span>
                <span className="inline-flex items-center gap-1">
                  <Inbox className="size-3.5" /> {event.responseCount} responses
                </span>
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="size-3.5" />
                  {event.startDate ? formatDate(event.startDate) : "No date"}
                </span>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-[var(--border)] pt-3">
                <Link
                  href={`/admin/events/${event.id}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800 hover:underline dark:text-teal-300"
                >
                  Open event <ArrowUpRight className="size-3.5" />
                </Link>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(event);
                      setDialogOpen(true);
                    }}
                    aria-label={`Edit ${event.name}`}
                    className="rounded-md p-1.5 text-[var(--muted)] transition hover:bg-black/5 hover:text-[var(--foreground)] dark:hover:bg-white/10"
                  >
                    <Pencil className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setArchiving(event)}
                    aria-label={event.status === "archived" ? `Restore ${event.name}` : `Archive ${event.name}`}
                    className="rounded-md p-1.5 text-[var(--muted)] transition hover:bg-black/5 hover:text-[var(--danger)] dark:hover:bg-white/10"
                  >
                    <Archive className="size-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <EventFormDialog open={dialogOpen} onClose={() => setDialogOpen(false)} onSaved={() => void load()} event={editing} />
      <ConfirmDialog
        open={Boolean(archiving)}
        onClose={() => setArchiving(null)}
        onConfirm={() => void archive()}
        busy={busy}
        title={archiving?.status === "archived" ? "Restore this event?" : "Archive this event?"}
        description={
          archiving?.status === "archived"
            ? "The event and its forms become active in the admin list again. Published forms stay published."
            : "The event moves to the archive. Its forms and responses are kept and remain accessible."
        }
        confirmLabel={archiving?.status === "archived" ? "Restore event" : "Archive event"}
        tone={archiving?.status === "archived" ? "primary" : "danger"}
      />
    </div>
  );
}

export function MiniSpinner() {
  return <Loader2 className="size-4 animate-spin" />;
}
