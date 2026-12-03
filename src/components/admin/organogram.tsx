"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, Minus, Network, Plus, RotateCcw } from "lucide-react";
import { cn, statusTone } from "@/lib/utils";
import { STATUS_LABELS, type SubmissionStatus } from "@/lib/config";

export interface OrganogramData {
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
}

const STATUS_KEYS: SubmissionStatus[] = ["new", "reviewed", "confirmed", "rejected"];

export function Organogram({ data, compact = false }: { data: OrganogramData; compact?: boolean }) {
  const [openEvents, setOpenEvents] = useState<string[]>(data.events.slice(0, 3).map((event) => event.id));
  const [openForms, setOpenForms] = useState<string[]>([]);
  const [zoom, setZoom] = useState(1);

  const totals = useMemo(() => {
    const forms = data.events.flatMap((event) => event.forms);
    return {
      events: data.events.length,
      forms: forms.length,
      responses: forms.reduce((sum, form) => sum + form.responseCount, 0),
    };
  }, [data]);

  const allForms = useMemo(() => data.events.flatMap((event) => event.forms), [data]);
  const maxResponses = Math.max(1, ...allForms.map((form) => form.responseCount));

  const toggleEvent = (id: string) =>
    setOpenEvents((current) => (current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id]));
  const toggleForm = (id: string) =>
    setOpenForms((current) => (current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id]));

  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-muted)]/60 px-4 py-2.5">
        <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--muted)]">
          <Network className="size-3.5 text-teal-700 dark:text-teal-300" /> Organogram
        </p>
        <div className="hidden items-center gap-1 sm:flex">
          <button
            type="button"
            onClick={() => setZoom((value) => Math.max(0.7, Number((value - 0.1).toFixed(1))))}
            aria-label="Zoom out"
            className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-1.5 text-[var(--muted)] transition hover:text-[var(--foreground)]"
          >
            <Minus className="size-3.5" />
          </button>
          <span className="w-10 text-center text-[11px] font-semibold tabular-nums text-[var(--muted)]">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            onClick={() => setZoom((value) => Math.min(1.3, Number((value + 0.1).toFixed(1))))}
            aria-label="Zoom in"
            className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-1.5 text-[var(--muted)] transition hover:text-[var(--foreground)]"
          >
            <Plus className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            aria-label="Reset zoom"
            className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-1.5 text-[var(--muted)] transition hover:text-[var(--foreground)]"
          >
            <RotateCcw className="size-3.5" />
          </button>
        </div>
      </div>

      <div className="overflow-auto p-4 sm:p-5" style={{ maxHeight: compact ? 380 : undefined }}>
        <div className="origin-top-left transition-transform" style={{ transform: `scale(${zoom})`, minWidth: compact ? 560 : 680 }}>
          <div className="flex flex-col items-center">
            <div className="inline-flex flex-col items-center rounded-2xl border border-teal-700/25 bg-teal-700 px-6 py-3 text-white shadow-[var(--shadow-soft)]">
              <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-gold-200">Platform</span>
              <span className="font-serif text-lg leading-tight">Voice Forms</span>
              <span className="mt-1 text-[10px] text-white/70">
                {totals.events} {totals.events === 1 ? "event" : "events"} · {totals.forms} {totals.forms === 1 ? "form" : "forms"} · {totals.responses} {totals.responses === 1 ? "response" : "responses"}
              </span>
            </div>
            <span className="h-5 w-px bg-[var(--border-strong)]" aria-hidden />
          </div>

          <div className={cn("grid gap-3", compact ? "sm:grid-cols-2" : "sm:grid-cols-2 xl:grid-cols-3")}>
            {data.events.map((event) => {
              const open = openEvents.includes(event.id);
              const eventResponses = event.forms.reduce((sum, form) => sum + form.responseCount, 0);
              return (
                <div key={event.id} className="rounded-xl border border-[var(--border)] bg-[var(--background)]/50">
                  <button
                    type="button"
                    onClick={() => toggleEvent(event.id)}
                    aria-expanded={open}
                    className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left transition hover:bg-teal-50/60 dark:hover:bg-teal-400/5"
                  >
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-[13px] font-semibold text-[var(--foreground)]">{event.name}</span>
                        {event.status === "archived" ? (
                          <span className="rounded bg-stone-100 px-1 py-0.5 text-[8px] font-bold uppercase text-stone-600 dark:bg-white/10 dark:text-stone-300">
                            archived
                          </span>
                        ) : null}
                      </span>
                      <span className="mt-0.5 block text-[10px] text-[var(--muted)]">
                        {event.forms.length} {event.forms.length === 1 ? "form" : "forms"} · {eventResponses} {eventResponses === 1 ? "response" : "responses"}
                      </span>
                    </span>
                    <ChevronDown className={cn("size-4 shrink-0 text-[var(--muted)] transition-transform", open && "rotate-180")} />
                  </button>

                  <AnimatePresence initial={false}>
                    {open ? (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                      >
                        <div className="space-y-2 border-t border-[var(--border)] px-2.5 py-2.5">
                          {event.forms.length === 0 ? (
                            <p className="px-1 py-2 text-[11px] text-[var(--muted)]">No forms yet.</p>
                          ) : null}
                          {event.forms.map((form) => {
                            const formOpen = openForms.includes(form.id);
                            const percent = form.cap ? Math.min(100, Math.round((form.responseCount / form.cap) * 100)) : Math.min(100, Math.round((form.responseCount / maxResponses) * 100));
                            return (
                              <div key={form.id} className="rounded-lg border border-[var(--border)] bg-[var(--surface)]">
                                <button
                                  type="button"
                                  onClick={() => toggleForm(form.id)}
                                  aria-expanded={formOpen}
                                  className="flex w-full items-center gap-2 px-2.5 py-2 text-left"
                                >
                                  <span className="min-w-0 flex-1">
                                    <span className="block truncate text-[11.5px] font-semibold">{form.title}</span>
                                    <span className="mt-1 flex items-center gap-2">
                                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--surface-muted)]">
                                        <span
                                          className="block h-full rounded-full bg-gradient-to-r from-teal-600 to-gold-400"
                                          style={{ width: `${Math.max(4, percent)}%` }}
                                        />
                                      </span>
                                      <span className="text-[9px] tabular-nums text-[var(--muted)]">
                                        {form.responseCount}
                                        {form.cap ? `/${form.cap}` : ""}
                                      </span>
                                    </span>
                                  </span>
                                  <span
                                    className={cn(
                                      "rounded-full px-1.5 py-0.5 text-[8px] font-bold uppercase",
                                      form.status === "published"
                                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300"
                                        : form.status === "closed"
                                          ? "bg-rose-50 text-rose-700 dark:bg-rose-400/10 dark:text-rose-300"
                                          : "bg-stone-100 text-stone-600 dark:bg-white/10 dark:text-stone-300",
                                    )}
                                  >
                                    {form.status}
                                  </span>
                                  <ChevronDown className={cn("size-3 text-[var(--muted)] transition-transform", formOpen && "rotate-180")} />
                                </button>
                                {formOpen ? (
                                  <div className="flex flex-wrap gap-1.5 border-t border-[var(--border)] px-2.5 py-2">
                                    {STATUS_KEYS.map((status) => (
                                      <Link
                                        key={status}
                                        href={`/admin/responses?formId=${form.id}&status=${status}`}
                                        className={cn(
                                          "rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide ring-1 ring-inset transition hover:brightness-95",
                                          statusTone(status),
                                        )}
                                      >
                                        {STATUS_LABELS[status]} {form.statuses[status] ?? 0}
                                      </Link>
                                    ))}
                                    <Link
                                      href={`/admin/forms/${form.id}/edit`}
                                      className="rounded-full border border-dashed border-[var(--border-strong)] px-2 py-0.5 text-[9px] font-semibold text-[var(--muted)] transition hover:border-teal-500 hover:text-teal-700"
                                    >
                                      Edit form
                                    </Link>
                                  </div>
                                ) : null}
                              </div>
                            );
                          })}
                          <Link
                            href="/admin/responses"
                            className="block rounded-md px-1 py-1 text-[10px] font-semibold text-teal-700 transition hover:underline dark:text-teal-300"
                          >
                            View responses →
                          </Link>
                        </div>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
