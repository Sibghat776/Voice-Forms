"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Copy,
  ExternalLink,
  FileText,
  Inbox,
  Pencil,
  Plus,
  QrCode,
  Search,
  Trash2,
} from "lucide-react";
import { Badge, Button, EmptyState, Input, PageHeader, Select, Skeleton } from "@/components/ui/primitives";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { ShareDialog } from "./share-dialog";
import { cn, formatDate } from "@/lib/utils";

interface FormRow {
  id: string;
  title: string;
  slug: string;
  status: "draft" | "published" | "closed";
  eventId: string;
  eventName: string;
  fieldCount: number;
  responseCount: number;
  maxSubmissions: number | null;
  createdAt: string;
  updatedAt: string;
}

type StatusFilter = "all" | "draft" | "published" | "closed";

export function FormsManager() {
  const { toast } = useToast();
  const [forms, setForms] = useState<FormRow[] | null>(null);
  const [status, setStatus] = useState<StatusFilter>("all");
  const [eventFilter, setEventFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [sharing, setSharing] = useState<FormRow | null>(null);
  const [deleting, setDeleting] = useState<FormRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [workingId, setWorkingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/forms", { cache: "no-store" });
      const payload = (await response.json()) as { ok: true; data: { forms: FormRow[] } } | { ok: false; error: { message: string } };
      if (!response.ok || !payload.ok) throw new Error(!payload.ok ? payload.error.message : "Could not load forms.");
      setForms(payload.data.forms);
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not load forms.", "error");
      setForms([]);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const events = useMemo(() => {
    const map = new Map<string, string>();
    for (const form of forms ?? []) map.set(form.eventId, form.eventName);
    return [...map.entries()].map(([id, name]) => ({ id, name }));
  }, [forms]);

  const filtered = useMemo(() => {
    if (!forms) return [];
    return forms.filter((form) => {
      if (status !== "all" && form.status !== status) return false;
      if (eventFilter !== "all" && form.eventId !== eventFilter) return false;
      if (query.trim() && !`${form.title} ${form.slug} ${form.eventName}`.toLowerCase().includes(query.trim().toLowerCase())) return false;
      return true;
    });
  }, [forms, status, eventFilter, query]);

  const setFormStatus = async (form: FormRow, next: "draft" | "published" | "closed") => {
    setWorkingId(form.id);
    try {
      const response = await fetch(`/api/admin/forms/${form.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      const payload = (await response.json()) as { ok: true } | { ok: false; error: { message: string } };
      if (!response.ok || !payload.ok) throw new Error(!payload.ok ? payload.error.message : "Could not update the form.");
      toast(next === "published" ? "Form published." : next === "closed" ? "Form closed." : "Form moved to draft.", "success");
      await load();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not update the form.", "error");
    } finally {
      setWorkingId(null);
    }
  };

  const duplicate = async (form: FormRow) => {
    setWorkingId(form.id);
    try {
      const response = await fetch(`/api/admin/forms/${form.id}/duplicate`, { method: "POST" });
      const payload = (await response.json()) as { ok: true; data: { id: string } } | { ok: false; error: { message: string } };
      if (!response.ok || !payload.ok) throw new Error(!payload.ok ? payload.error.message : "Could not duplicate the form.");
      toast("Form duplicated as a draft.", "success");
      await load();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not duplicate the form.", "error");
    } finally {
      setWorkingId(null);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/forms/${deleting.id}`, { method: "DELETE" });
      const payload = (await response.json()) as { ok: true } | { ok: false; error: { message: string } };
      if (!response.ok || !payload.ok) throw new Error(!payload.ok ? payload.error.message : "Could not delete the form.");
      toast("Form and its responses deleted.", "success");
      setDeleting(null);
      await load();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not delete the form.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        kicker="Forms"
        title="Forms"
        description="Create, publish and share your forms."
        actions={
          <Link
            href="/admin/forms/new"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800 dark:bg-teal-400 dark:text-teal-950"
          >
            <Plus className="size-4" /> New form
          </Link>
        }
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-0.5">
          {(["all", "published", "draft", "closed"] as StatusFilter[]).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setStatus(option)}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-semibold capitalize transition",
                status === option ? "bg-[var(--surface)] text-teal-800 shadow-sm dark:text-teal-200" : "text-[var(--muted)] hover:text-[var(--foreground)]",
              )}
            >
              {option}
              {forms ? ` (${option === "all" ? forms.length : forms.filter((form) => form.status === option).length})` : ""}
            </button>
          ))}
        </div>
        <div className="flex w-full gap-2 sm:max-w-md">
          <Select
            value={eventFilter}
            onChange={(event) => setEventFilter(event.target.value)}
            aria-label="Filter by event"
            className="h-9 w-44 shrink-0 text-sm"
          >
            <option value="all">All events</option>
            {events.map((event) => (
              <option key={event.id} value={event.id}>
                {event.name}
              </option>
            ))}
          </Select>
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--muted)]" aria-hidden />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search forms…"
              aria-label="Search forms"
              className="h-9 pl-9 text-sm"
            />
          </div>
        </div>
      </div>

      {forms === null ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-[92px]" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title={forms.length === 0 ? "No forms yet" : "No forms match this filter"}
          description={
            forms.length === 0
              ? "Create your first form."
              : "Try a different status or clear the search."
          }
          action={
            forms.length === 0 ? (
              <Link href="/admin/forms/new" className="inline-flex h-10 items-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white">
                <Plus className="size-4" /> Create a form
              </Link>
            ) : (
              <Button variant="outline" onClick={() => { setQuery(""); setStatus("all"); setEventFilter("all"); }}>
                Clear filters
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-2">
          {filtered.map((form) => (
            <article key={form.id} className="surface p-4 transition hover:border-teal-300">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-400/10 dark:text-teal-300">
                    <FileText className="size-4.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/admin/forms/${form.id}/edit`} className="truncate text-sm font-semibold hover:text-teal-700 hover:underline">
                        {form.title}
                      </Link>
                      <Badge tone={form.status === "published" ? "teal" : form.status === "closed" ? "crimson" : "neutral"}>{form.status}</Badge>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-[var(--muted)]">
                      {form.eventName} · /f/{form.slug}
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-[var(--muted)]">
                      <span className="inline-flex items-center gap-1">
                        <Inbox className="size-3" /> {form.responseCount} responses
                        {form.maxSubmissions ? ` / ${form.maxSubmissions}` : ""}
                      </span>
                      <span>{form.fieldCount} fields</span>
                      <span>Updated {formatDate(form.updatedAt, "d MMM yyyy")}</span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <Link
                    href={`/f/${form.slug}`}
                    target="_blank"
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 text-[11px] font-semibold transition hover:border-teal-500"
                  >
                    <ExternalLink className="size-3" /> Open
                  </Link>
                  <Link
                    href={`/admin/forms/${form.id}/edit`}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 text-[11px] font-semibold transition hover:border-teal-500"
                  >
                    <Pencil className="size-3" /> Edit
                  </Link>
                  <button
                    type="button"
                    onClick={() => setSharing(form)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 text-[11px] font-semibold transition hover:border-teal-500"
                  >
                    <QrCode className="size-3" /> Share
                  </button>
                  <button
                    type="button"
                    onClick={() => void duplicate(form)}
                    disabled={workingId === form.id}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 text-[11px] font-semibold transition hover:border-teal-500 disabled:opacity-50"
                  >
                    <Copy className="size-3" /> Duplicate
                  </button>
                  {form.status === "published" ? (
                    <button
                      type="button"
                      onClick={() => void setFormStatus(form, "closed")}
                      disabled={workingId === form.id}
                      className="inline-flex h-8 items-center rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-[11px] font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50 dark:border-rose-400/20 dark:bg-rose-400/10 dark:text-rose-300"
                    >
                      Close
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void setFormStatus(form, "published")}
                      disabled={workingId === form.id}
                      className="inline-flex h-8 items-center rounded-lg bg-teal-700 px-2.5 text-[11px] font-semibold text-white transition hover:bg-teal-800 disabled:opacity-50 dark:bg-teal-400 dark:text-teal-950"
                    >
                      Publish
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDeleting(form)}
                    aria-label={`Delete ${form.title}`}
                    className="inline-flex size-8 items-center justify-center rounded-lg text-[var(--muted)] transition hover:bg-rose-50 hover:text-[var(--danger)] dark:hover:bg-rose-400/10"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {sharing ? <ShareDialog open={Boolean(sharing)} onClose={() => setSharing(null)} slug={sharing.slug} title={sharing.title} /> : null}

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => void remove()}
        busy={busy}
        title={`Delete “${deleting?.title ?? "this form"}”?`}
        description="This permanently deletes the form and every response it received."
        confirmLabel="Delete permanently"
      />
    </div>
  );
}
