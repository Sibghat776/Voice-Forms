"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  Columns3,
  Download,
  ExternalLink,
  FileText,
  Inbox,
  Loader2,
  MessageCircle,
  Phone,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Button, EmptyState, PageHeader, Skeleton, Input, Select } from "@/components/ui/primitives";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { cn, formatDate, statusTone, timeAgo, waLink, telLink, stringifyAnswer } from "@/lib/utils";
import { STATUS_LABELS, STATUSES, type SubmissionStatus } from "@/lib/config";
import type { FormField } from "@/lib/form-schema";
import { isInputField } from "@/lib/form-schema";

interface Row {
  id: string;
  refNo: string;
  status: SubmissionStatus;
  note: string;
  createdAt: string;
  formId: string;
  formTitle: string;
  formSlug: string;
  eventName: string;
  school: string;
  person: string;
  phone: string;
  userAgentFamily: string;
}

interface ListResponse {
  items: Row[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface Detail {
  submission: {
    id: string;
    refNo: string;
    status: SubmissionStatus;
    note: string;
    answers: Record<string, unknown>;
    files: Record<string, string>;
    consent: boolean;
    userAgentFamily: string;
    createdAt: string;
    updatedAt: string;
  };
  form: { id: string; title: string; slug: string; fields: FormField[] } | null;
  event: { id: string; name: string } | null;
}

const COLUMN_OPTIONS = [
  { key: "refNo", label: "Reference" },
  { key: "school", label: "School" },
  { key: "person", label: "Person 1" },
  { key: "phone", label: "Contact" },
  { key: "formTitle", label: "Form" },
  { key: "createdAt", label: "Received" },
  { key: "status", label: "Status" },
] as const;

type ColumnKey = (typeof COLUMN_OPTIONS)[number]["key"];

export function ResponsesManager({
  initialFormId = "",
  initialStatus = "all",
  initialQuery = "",
}: {
  initialFormId?: string;
  initialStatus?: string;
  initialQuery?: string;
}) {
  const { toast } = useToast();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [status, setStatus] = useState(initialStatus || "all");
  const [formId, setFormId] = useState(initialFormId);
  const [eventFilter, setEventFilter] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sort, setSort] = useState("createdAt");
  const [loading, setLoading] = useState(true);
  const [forms, setForms] = useState<{ id: string; title: string; eventId: string; eventName: string }[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [savingDetail, setSavingDetail] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const [statusDraft, setStatusDraft] = useState<SubmissionStatus>("new");
  const [deleting, setDeleting] = useState<Row | null>(null);
  const [bulkDelete, setBulkDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<ColumnKey[]>(["refNo", "school", "person", "phone", "createdAt", "status"]);
  const [columnsOpen, setColumnsOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const openedFromRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 320);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    setPage(1);
  }, [debouncedQuery, status, formId, eventFilter, from, to, sort]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "20", sort });
      if (debouncedQuery) params.set("q", debouncedQuery);
      if (status !== "all") params.set("status", status);
      if (formId) params.set("formId", formId);
      if (eventFilter !== "all") params.set("eventId", eventFilter);
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      const response = await fetch(`/api/admin/submissions?${params.toString()}`, { cache: "no-store" });
      const payload = (await response.json()) as { ok: true; data: ListResponse } | { ok: false; error: { message: string } };
      if (!response.ok || !payload.ok) throw new Error(!payload.ok ? payload.error.message : "Could not load responses.");
      setRows(payload.data.items);
      setTotal(payload.data.total);
      setTotalPages(payload.data.totalPages);
      setSelected((current) => current.filter((id) => payload.data.items.some((row) => row.id === id)));
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not load responses.", "error");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [page, sort, debouncedQuery, status, formId, eventFilter, from, to, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    (async () => {
      try {
        const response = await fetch("/api/admin/forms", { cache: "no-store" });
        const payload = (await response.json()) as { ok: true; data: { forms: { id: string; title: string; eventId: string; eventName: string }[] } } | { ok: false };
        if (response.ok && payload.ok) setForms(payload.data.forms);
      } catch {
        /* filter list stays empty */
      }
    })();
  }, []);

  const allSelected = rows !== null && rows.length > 0 && rows.every((row) => selected.includes(row.id));

  const toggleAll = () => {
    if (!rows) return;
    setSelected(allSelected ? [] : rows.map((row) => row.id));
  };

  const openDetail = async (rowId: string, trigger?: HTMLElement) => {
    openedFromRef.current = trigger ?? null;
    setDetailLoading(true);
    try {
      const response = await fetch(`/api/admin/submissions/${rowId}`, { cache: "no-store" });
      const payload = (await response.json()) as { ok: true; data: Detail } | { ok: false; error: { message: string } };
      if (!response.ok || !payload.ok) throw new Error(!payload.ok ? payload.error.message : "Could not load the response.");
      setDetail(payload.data);
      setNoteDraft(payload.data.submission.note ?? "");
      setStatusDraft(payload.data.submission.status);
      window.setTimeout(() => closeRef.current?.focus(), 60);
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not load the response.", "error");
    } finally {
      setDetailLoading(false);
    }
  };

  const closeDetail = () => {
    setDetail(null);
    openedFromRef.current?.focus?.();
  };

  useEffect(() => {
    if (!detail) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeDetail();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [detail]);

  const saveDetail = async () => {
    if (!detail) return;
    setSavingDetail(true);
    try {
      const response = await fetch(`/api/admin/submissions/${detail.submission.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: statusDraft, note: noteDraft }),
      });
      const payload = (await response.json()) as { ok: true } | { ok: false; error: { message: string } };
      if (!response.ok || !payload.ok) throw new Error(!payload.ok ? payload.error.message : "Could not save the response.");
      toast("Response updated.", "success");
      setDetail((current) =>
        current ? { ...current, submission: { ...current.submission, status: statusDraft, note: noteDraft } } : current,
      );
      await load();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not save the response.", "error");
    } finally {
      setSavingDetail(false);
    }
  };

  const deleteOne = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/submissions/${deleting.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Could not delete the response.");
      toast("Response deleted.", "success");
      setDeleting(null);
      if (detail?.submission.id === deleting.id) closeDetail();
      await load();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not delete the response.", "error");
    } finally {
      setBusy(false);
    }
  };

  const bulkUpdate = async (next: SubmissionStatus) => {
    if (selected.length === 0) return;
    setBusy(true);
    try {
      const response = await fetch("/api/admin/submissions/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selected, action: "status", status: next }),
      });
      const payload = (await response.json()) as { ok: true; data: { updated: number } } | { ok: false; error: { message: string } };
      if (!response.ok || !payload.ok) throw new Error(!payload.ok ? payload.error.message : "Bulk update failed.");
      toast(`${payload.data.updated} responses updated.`, "success");
      setSelected([]);
      await load();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Bulk update failed.", "error");
    } finally {
      setBusy(false);
    }
  };

  const bulkRemove = async () => {
    setBusy(true);
    try {
      const response = await fetch("/api/admin/submissions/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selected, action: "delete" }),
      });
      const payload = (await response.json()) as { ok: true; data: { deleted: number } } | { ok: false; error: { message: string } };
      if (!response.ok || !payload.ok) throw new Error(!payload.ok ? payload.error.message : "Bulk delete failed.");
      toast(`${payload.data.deleted} responses deleted.`, "success");
      setSelected([]);
      setBulkDelete(false);
      await load();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Bulk delete failed.", "error");
    } finally {
      setBusy(false);
    }
  };

  const pdfHref = useMemo(() => {
    if (!formId) return "";
    const params = new URLSearchParams({ formId });
    if (status !== "all") params.set("status", status);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (debouncedQuery) params.set("q", debouncedQuery);
    return `/api/admin/exports/pdf?${params.toString()}`;
  }, [formId, status, from, to, debouncedQuery]);
  const activeFilters = Boolean(debouncedQuery || status !== "all" || formId || eventFilter !== "all" || from || to);

  return (
    <div>
      <PageHeader
        kicker="Responses"
        title="Responses"
        description="Search, filter and review every response."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => void load()} loading={loading} icon={<RefreshCw className="size-3.5" />}>
              Refresh
            </Button>
            {pdfHref ? (
              <a
                href={pdfHref}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-teal-700 px-3 text-xs font-semibold text-white transition hover:bg-teal-800 dark:bg-teal-400 dark:text-teal-950 dark:hover:bg-teal-300"
              >
                <Download className="size-3.5" /> Download PDF
              </a>
            ) : (
              <span
                title="Choose a form to download its report"
                aria-disabled="true"
                className="inline-flex h-8 cursor-not-allowed items-center gap-1.5 rounded-lg bg-[var(--surface-muted)] px-3 text-xs font-semibold text-[var(--muted)] opacity-60"
              >
                <Download className="size-3.5" /> Download PDF
              </span>
            )}
          </>
        }
      />

      <div className="surface mb-3 p-3">
        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-12">
          <div className="relative xl:col-span-4">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--muted)]" aria-hidden />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search name, school, phone, reference…"
              aria-label="Search responses"
              className="h-9 pl-9 text-sm"
            />
          </div>
          <Select value={eventFilter} onChange={(event) => setEventFilter(event.target.value)} aria-label="Filter by event" className="h-9 text-sm xl:col-span-2">
            <option value="all">All events</option>
            {[...new Map(forms.map((form) => [form.eventId, form.eventName])).entries()].map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Select>
          <Select value={formId} onChange={(event) => setFormId(event.target.value)} aria-label="Filter by form" className="h-9 text-sm xl:col-span-3">
            <option value="">All forms</option>
            {forms.filter((form) => eventFilter === "all" || form.eventId === eventFilter).map((form) => (
              <option key={form.id} value={form.id}>
                {form.eventName} — {form.title}
              </option>
            ))}
          </Select>
          <Select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter by status" className="h-9 text-sm xl:col-span-2">
            <option value="all">All statuses</option>
            {STATUSES.map((option) => (
              <option key={option} value={option}>
                {STATUS_LABELS[option]}
              </option>
            ))}
          </Select>
          <div className="flex items-center gap-1.5 xl:col-span-2">
            <Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} aria-label="From date" className="h-9 text-xs" />
            <span className="text-[10px] text-[var(--muted)]">to</span>
            <Input type="date" value={to} onChange={(event) => setTo(event.target.value)} aria-label="To date" className="h-9 text-xs" />
          </div>
          <div className="relative xl:col-span-1">
            <button
              type="button"
              onClick={() => setColumnsOpen((current) => !current)}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border-strong)] text-xs font-semibold"
              aria-expanded={columnsOpen}
            >
              <Columns3 className="size-3.5" />
              <span className="xl:hidden">Columns</span>
            </button>
            {columnsOpen ? (
              <div className="absolute right-0 top-10 z-20 w-48 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2 shadow-[var(--shadow-lifted)]">
                {COLUMN_OPTIONS.map((column) => {
                  const checked = visibleColumns.includes(column.key);
                  return (
                    <label key={column.key} className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-xs hover:bg-black/5 dark:hover:bg-white/10">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setVisibleColumns((current) =>
                            checked ? current.filter((key) => key !== column.key) : [...current, column.key],
                          )
                        }
                        className="accent-teal-700"
                      />
                      {column.label}
                    </label>
                  );
                })}
                <button type="button" onClick={() => setColumnsOpen(false)} className="mt-1 w-full rounded bg-[var(--surface-muted)] py-1 text-[10px] font-semibold">
                  Done
                </button>
              </div>
            ) : null}
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--muted)]">
          <span>
            {total} response{total === 1 ? "" : "s"}
            {activeFilters ? " matching your filters" : " in total"}
          </span>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1">
              Sort
              <select value={sort} onChange={(event) => setSort(event.target.value)} className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-1.5 py-1 text-[11px]">
                <option value="createdAt">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="refNo">Reference</option>
                <option value="status">Status</option>
              </select>
            </label>
            {activeFilters ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setStatus("all");
                  setFormId("");
                  setEventFilter("all");
                  setFrom("");
                  setTo("");
                }}
                className="font-semibold text-teal-800 hover:underline dark:text-teal-300"
              >
                Clear filters
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {selected.length > 0 ? (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-teal-200 bg-teal-50/80 px-3 py-2 dark:border-teal-400/20 dark:bg-teal-400/10"
          >
            <span className="text-xs font-semibold text-teal-900 dark:text-teal-100">{selected.length} selected</span>
            <div className="ml-auto flex flex-wrap items-center gap-1.5">
              {STATUSES.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => void bulkUpdate(option)}
                  disabled={busy}
                  className="rounded-md border border-teal-300/60 bg-white px-2 py-1 text-[10px] font-semibold text-teal-900 transition hover:bg-teal-100 disabled:opacity-50 dark:bg-white/10 dark:text-teal-100"
                >
                  Mark {STATUS_LABELS[option].toLowerCase()}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setBulkDelete(true)}
                className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-white px-2 py-1 text-[10px] font-semibold text-rose-700 dark:bg-white/10"
              >
                <Trash2 className="size-3" /> Delete
              </button>
              <button type="button" onClick={() => setSelected([])} className="rounded-md p-1 text-teal-900/60 hover:text-teal-900" aria-label="Clear selection">
                <X className="size-3.5" />
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {rows === null ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-14" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<Inbox className="size-7" />}
          title={activeFilters ? "No responses match" : "No responses yet"}
          description={
            activeFilters
              ? "Try a different search, or clear the filters to see everything."
              : "As soon as someone submits a published form, their response appears here."
          }
          action={
            activeFilters ? (
              <Button
                variant="outline"
                onClick={() => {
                  setQuery("");
                  setStatus("all");
                  setFormId("");
                  setEventFilter("all");
                  setFrom("");
                  setTo("");
                }}
              >
                Clear filters
              </Button>
            ) : (
              <Link href="/admin/forms" className="inline-flex h-10 items-center rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white">
                Go to forms
              </Link>
            )
          }
        />
      ) : (
        <>
          <div className="surface hidden overflow-hidden lg:block">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--surface-muted)]/60 text-[10px] uppercase tracking-wider text-[var(--muted)]">
                  <th className="w-10 px-3 py-2.5">
                    <input type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Select all responses" className="accent-teal-700" />
                  </th>
                  {visibleColumns.includes("refNo") ? <th className="px-2 py-2.5 font-bold">Reference</th> : null}
                  {visibleColumns.includes("school") ? <th className="px-2 py-2.5 font-bold">School</th> : null}
                  {visibleColumns.includes("person") ? <th className="px-2 py-2.5 font-bold">Person 1</th> : null}
                  {visibleColumns.includes("phone") ? <th className="px-2 py-2.5 font-bold">Contact</th> : null}
                  {visibleColumns.includes("formTitle") ? <th className="px-2 py-2.5 font-bold">Form</th> : null}
                  {visibleColumns.includes("createdAt") ? <th className="px-2 py-2.5 font-bold">Received</th> : null}
                  {visibleColumns.includes("status") ? <th className="px-2 py-2.5 font-bold">Status</th> : null}
                  <th className="w-24 px-2 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const wa = waLink(row.phone);
                  const tel = telLink(row.phone);
                  return (
                    <tr key={row.id} className="group border-b border-[var(--border)]/70 transition hover:bg-teal-50/30 dark:hover:bg-teal-400/5">
                      <td className="px-3 py-2.5">
                        <input
                          type="checkbox"
                          checked={selected.includes(row.id)}
                          onChange={() =>
                            setSelected((current) => (current.includes(row.id) ? current.filter((id) => id !== row.id) : [...current, row.id]))
                          }
                          aria-label={`Select ${row.refNo}`}
                          className="accent-teal-700"
                        />
                      </td>
                      {visibleColumns.includes("refNo") ? (
                        <td className="px-2 py-2.5">
                          <button type="button" onClick={(event) => void openDetail(row.id, event.currentTarget)} className="font-mono text-[11px] font-semibold text-teal-800 hover:underline dark:text-teal-300">
                            {row.refNo}
                          </button>
                        </td>
                      ) : null}
                      {visibleColumns.includes("school") ? (
                        <td className="max-w-[220px] truncate px-2 py-2.5 font-medium">{row.school || "—"}</td>
                      ) : null}
                      {visibleColumns.includes("person") ? <td className="px-2 py-2.5 text-[var(--muted)]">{row.person || "—"}</td> : null}
                      {visibleColumns.includes("phone") ? (
                        <td className="px-2 py-2.5">
                          {row.phone ? (
                            <span className="inline-flex items-center gap-1">
                              {wa ? (
                                <a href={wa} target="_blank" rel="noreferrer noopener" aria-label={`WhatsApp ${row.refNo}`} className="rounded p-0.5 text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300">
                                  <MessageCircle className="size-3.5" />
                                </a>
                              ) : null}
                              {tel ? (
                                <a href={tel} aria-label={`Call ${row.refNo}`} className="rounded p-0.5 text-[var(--muted)] hover:text-[var(--foreground)]">
                                  <Phone className="size-3.5" />
                                </a>
                              ) : null}
                              <span className="font-mono text-[10px]">{row.phone}</span>
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                      ) : null}
                      {visibleColumns.includes("formTitle") ? (
                        <td className="max-w-[180px] truncate px-2 py-2.5 text-[var(--muted)]">{row.formTitle}</td>
                      ) : null}
                      {visibleColumns.includes("createdAt") ? (
                        <td className="whitespace-nowrap px-2 py-2.5 text-[var(--muted)]" title={formatDate(row.createdAt, "d MMM yyyy, h:mm a")}>
                          {timeAgo(row.createdAt)}
                        </td>
                      ) : null}
                      {visibleColumns.includes("status") ? (
                        <td className="px-2 py-2.5">
                          <span className={cn("inline-flex rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ring-1 ring-inset", statusTone(row.status))}>
                            {STATUS_LABELS[row.status]}
                          </span>
                        </td>
                      ) : null}
                      <td className="px-2 py-2.5">
                        <div className="flex items-center justify-end gap-0.5 opacity-60 transition group-hover:opacity-100">
                          <button type="button" onClick={(event) => void openDetail(row.id, event.currentTarget)} className="rounded p-1 text-[var(--muted)] hover:text-teal-700" aria-label={`View ${row.refNo}`}>
                            <ExternalLink className="size-3.5" />
                          </button>
                          <a href={`/api/admin/submissions/${row.id}/pdf`} target="_blank" rel="noreferrer" className="rounded p-1 text-[var(--muted)] hover:text-teal-700" aria-label={`PDF for ${row.refNo}`}>
                            <FileText className="size-3.5" />
                          </a>
                          <button type="button" onClick={() => setDeleting(row)} className="rounded p-1 text-[var(--muted)] hover:text-[var(--danger)]" aria-label={`Delete ${row.refNo}`}>
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="space-y-2 lg:hidden">
            {rows.map((row) => (
              <button
                key={row.id}
                type="button"
                onClick={(event) => void openDetail(row.id, event.currentTarget)}
                className="surface flex w-full flex-col gap-1.5 p-3 text-left"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold text-teal-800 dark:text-teal-300">{row.refNo}</span>
                  <span className={cn("rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ring-1 ring-inset", statusTone(row.status))}>
                    {STATUS_LABELS[row.status]}
                  </span>
                </div>
                <p className="text-[13px] font-semibold">{row.school || row.person || "Response"}</p>
                <p className="text-[11px] text-[var(--muted)]">
                  {row.person ? `${row.person} · ` : ""}
                  {row.formTitle}
                </p>
                <div className="flex items-center justify-between text-[10px] text-[var(--muted)]">
                  <span>{row.phone || "No phone"}</span>
                  <span>{timeAgo(row.createdAt)}</span>
                </div>
              </button>
            ))}
          </div>

          <div className="mt-3 flex items-center justify-between text-xs">
            <p className="text-[var(--muted)]">
              Page {page} of {totalPages}
            </p>
            <div className="flex items-center gap-1.5">
              <Button variant="outline" size="sm" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page <= 1}>
                Previous
              </Button>
              <Button variant="outline" size="sm" onClick={() => setPage((current) => Math.min(totalPages, current + 1))} disabled={page >= totalPages}>
                Next
              </Button>
            </div>
          </div>
        </>
      )}

      <AnimatePresence>
        {detail || detailLoading ? (
          <div className="fixed inset-0 z-[85] flex justify-end">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/45 backdrop-blur-[2px]" onClick={closeDetail} />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="Response detail"
              initial={{ x: 60, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 60, opacity: 0 }}
              transition={{ type: "tween", duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="relative flex h-full w-full max-w-lg flex-col border-l border-[var(--border)] bg-[var(--surface)] shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--muted)]">Response</p>
                  <p className="font-mono text-sm font-bold text-teal-800 dark:text-teal-300">{detail?.submission.refNo ?? "Loading…"}</p>
                </div>
                <button ref={closeRef} type="button" onClick={closeDetail} aria-label="Close detail" className="rounded-lg p-2 text-[var(--muted)] hover:bg-black/5 dark:hover:bg-white/10">
                  <X className="size-4" />
                </button>
              </div>

              {detailLoading && !detail ? (
                <div className="space-y-3 p-4">
                  <Skeleton className="h-20" />
                  <Skeleton className="h-40" />
                </div>
              ) : detail ? (
                <>
                  <div className="min-h-0 flex-1 overflow-y-auto p-4">
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ring-1 ring-inset", statusTone(detail.submission.status))}>
                        {STATUS_LABELS[detail.submission.status]}
                      </span>
                      <span className="text-[11px] text-[var(--muted)]">{formatDate(detail.submission.createdAt, "d MMM yyyy, h:mm a")}</span>
                      <span className="text-[11px] text-[var(--muted)]">· {detail.submission.userAgentFamily}</span>
                    </div>

                    <div className="space-y-3">
                      {(detail.form?.fields ?? []).filter((field) => isInputField(field.type)).map((field) => (
                        <AnswerRow key={field.id} field={field} value={detail.submission.answers[field.id]} />
                      ))}
                    </div>

                    <div className="mt-4 rounded-xl border border-[var(--border)] p-3">
                      <label htmlFor="response-status" className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">
                        Status
                      </label>
                      <Select id="response-status" value={statusDraft} onChange={(event) => setStatusDraft(event.target.value as SubmissionStatus)} className="h-9 text-sm">
                        {STATUSES.map((option) => (
                          <option key={option} value={option}>
                            {STATUS_LABELS[option]}
                          </option>
                        ))}
                      </Select>
                      <label htmlFor="response-note" className="mb-1.5 mt-3 block text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">
                        Internal note
                      </label>
                      <textarea
                        id="response-note"
                        value={noteDraft}
                        onChange={(event) => setNoteDraft(event.target.value)}
                        rows={3}
                        placeholder="Visible only to admins."
                        className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] p-2 text-xs outline-none focus:border-teal-600"
                      />
                      <div className="mt-2 flex items-center justify-between text-[10px] text-[var(--muted)]">
                        <span>{detail.submission.consent ? "Consent recorded" : "No consent recorded"}</span>
                        <button type="button" onClick={() => void saveDetail()} disabled={savingDetail} className="inline-flex h-8 items-center gap-1 rounded-lg bg-teal-700 px-3 text-[11px] font-semibold text-white disabled:opacity-60 dark:bg-teal-400 dark:text-teal-950">
                          {savingDetail ? <Loader2 className="size-3 animate-spin" /> : null} Save
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] p-3">
                    <a href={`/api/admin/submissions/${detail.submission.id}/pdf`} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal-700 px-3 text-xs font-semibold text-white dark:bg-teal-400 dark:text-teal-950">
                      <FileText className="size-3.5" /> Open filled PDF
                    </a>
                    <a
                      href={`/api/admin/submissions/${detail.submission.id}/pdf`}
                      target="_blank"
                      rel="noreferrer"
                      title="Opens the PDF, then use your browser's print button"
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] px-3 text-xs font-semibold"
                    >
                      Print
                    </a>
                    <a
                      href={whatsappShare(detail)}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 px-3 text-xs font-semibold text-emerald-800 dark:border-emerald-400/30 dark:text-emerald-300"
                    >
                      <MessageCircle className="size-3.5" /> WhatsApp
                    </a>
                    {detail.form ? (
                      <Link href={`/admin/responses?formId=${detail.form.id}`} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] px-3 text-xs font-semibold">
                        All responses
                      </Link>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setDeleting({ ...(rows?.find((row) => row.id === detail.submission.id) ?? { id: detail.submission.id, refNo: detail.submission.refNo }) } as Row)}
                      className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 px-3 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 dark:border-rose-400/20 dark:text-rose-300"
                    >
                      <Trash2 className="size-3.5" /> Delete
                    </button>
                  </div>
                </>
              ) : null}
            </motion.aside>
          </div>
        ) : null}
      </AnimatePresence>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => void deleteOne()}
        busy={busy}
        title={`Delete ${deleting?.refNo ?? "this response"}?`}
        description="This removes the response and its images for good."
        confirmLabel="Delete response"
      />
      <ConfirmDialog
        open={bulkDelete}
        onClose={() => setBulkDelete(false)}
        onConfirm={() => void bulkRemove()}
        busy={busy}
        title={`Delete ${selected.length} responses?`}
        description="This removes the selected responses and their images for good."
        confirmLabel="Delete selected"
      />
    </div>
  );
}

function whatsappShare(detail: Detail): string {
  const phoneField = detail.form?.fields.find((field) => field.type === "phone");
  const phone = phoneField ? stringifyAnswer(phoneField, detail.submission.answers[phoneField.id]) : "";
  const base = waLink(phone) ?? "https://wa.me/";
  const name = detail.submission.refNo;
  const message = `Your ${detail.event?.name ?? "registration"} response has been received. Reference: ${name}.`;
  return `${base}?text=${encodeURIComponent(message)}`;
}

function AnswerRow({ field, value }: { field: FormField; value: unknown }) {
  if (field.type === "repeater") {
    const rows = Array.isArray(value) ? value : [];
    return (
      <div className="rounded-lg border border-[var(--border)] p-2.5">
        <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">{field.label}</p>
        {rows.length === 0 ? <p className="mt-1 text-xs text-[var(--muted)]">No entries</p> : null}
        {rows.map((row, index) => (
          <div key={index} className="mt-2 border-t border-[var(--border)] pt-2 first:border-0 first:pt-0">
            <p className="text-[10px] font-semibold text-teal-700 dark:text-teal-300">
              {field.repeatLabel ?? "Entry"} {index + 1}
            </p>
            {(field.fields ?? []).map((nested) => (
              <p key={nested.id} className="mt-0.5 text-xs">
                <span className="text-[var(--muted)]">{nested.label}: </span>
                {stringifyAnswer(nested, (row as Record<string, unknown>)[nested.id]) || "—"}
              </p>
            ))}
          </div>
        ))}
      </div>
    );
  }

  if (["image", "signature", "file"].includes(field.type)) {
    const src = typeof value === "string" ? value : "";
    return (
      <div className="rounded-lg border border-[var(--border)] p-2.5">
        <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">{field.label}</p>
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={field.label} className="max-h-48 rounded-md border border-[var(--border)] bg-white object-contain p-1" />
        ) : (
          <p className="text-xs text-[var(--muted)]">Not provided</p>
        )}
      </div>
    );
  }

  const text = stringifyAnswer(field, value);
  const wa = field.type === "phone" && text ? waLink(text) : null;
  const tel = field.type === "phone" && text ? telLink(text) : null;

  return (
    <div className="flex items-start justify-between gap-3 border-b border-[var(--border)]/60 pb-2 last:border-0">
      <p className="w-2/5 shrink-0 text-[11px] font-medium text-[var(--muted)]">{field.label}</p>
      <div className="min-w-0 flex-1 text-right text-xs font-medium">
        {wa || tel ? (
          <span className="inline-flex items-center gap-1.5">
            {wa ? (
              <a href={wa} target="_blank" rel="noreferrer noopener" className="text-emerald-700 dark:text-emerald-300" aria-label="Open WhatsApp">
                <MessageCircle className="size-3.5" />
              </a>
            ) : null}
            {tel ? (
              <a href={tel} className="text-[var(--muted)]" aria-label="Call">
                <Phone className="size-3.5" />
              </a>
            ) : null}
            {text}
          </span>
        ) : (
          <span className="whitespace-pre-wrap">{text || "—"}</span>
        )}
      </div>
    </div>
  );
}
