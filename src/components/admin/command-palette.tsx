"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "@/components/ui/dialog";
import {
  ArrowRight,
  CalendarDays,
  FileText,
  Inbox,
  LayoutDashboard,
  Loader2,
  Network,
  Search,
  Download,
  History,
  ChartNoAxesColumn,
} from "lucide-react";
import { useToast } from "@/components/ui/toast";

interface SearchResults {
  forms: { id: string; title: string; slug: string; status: string }[];
  events: { id: string; name: string }[];
  submissions: { id: string; refNo: string; label: string }[];
}

const QUICK_LINKS = [
  { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { label: "Organogram", href: "/admin/organogram", icon: Network },
  { label: "Events", href: "/admin/events", icon: CalendarDays },
  { label: "Forms", href: "/admin/forms", icon: FileText },
  { label: "Responses", href: "/admin/responses", icon: Inbox },
  { label: "Analytics", href: "/admin/analytics", icon: ChartNoAxesColumn },
  { label: "Exports", href: "/admin/exports", icon: Download },
  { label: "Activity", href: "/admin/activity", icon: History },
];

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { toast } = useToast();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults | null>(null);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setResults(null);
      setActive(0);
    }
  }, [open]);

  useEffect(() => {
    if (!open || query.trim().length < 2) {
      setResults(null);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const response = await fetch(`/api/admin/search?q=${encodeURIComponent(query.trim())}`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("search failed");
        const payload = (await response.json()) as { ok: true; data: SearchResults };
        setResults(payload.data);
        setActive(0);
      } catch (error) {
        if (!(error instanceof DOMException)) toast("Search is unavailable right now.", "error");
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query, open, toast]);

  const items = results
    ? [
        ...results.forms.map((form) => ({
          key: `form-${form.id}`,
          label: form.title,
          hint: `/f/${form.slug} · ${form.status}`,
          icon: FileText,
          run: () => router.push(`/admin/forms/${form.id}/edit`),
        })),
        ...results.events.map((event) => ({
          key: `event-${event.id}`,
          label: event.name,
          hint: "Event",
          icon: CalendarDays,
          run: () => router.push(`/admin/events/${event.id}`),
        })),
        ...results.submissions.map((submission) => ({
          key: `sub-${submission.id}`,
          label: submission.refNo,
          hint: submission.label || "Response",
          icon: Inbox,
          run: () => router.push(`/admin/responses?q=${encodeURIComponent(submission.refNo)}`),
        })),
      ]
    : QUICK_LINKS.map((link) => ({
        key: link.href,
        label: link.label,
        hint: "Go to",
        icon: link.icon,
        run: () => router.push(link.href),
      }));

  const go = (index: number) => {
    const item = items[index];
    if (!item) return;
    onClose();
    item.run();
  };

  return (
    <Dialog open={open} onClose={onClose} title="Command palette" description="Jump to a page, form, event or response." size="lg">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[var(--muted)]" aria-hidden />
        <input
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setActive((current) => Math.min(items.length - 1, current + 1));
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setActive((current) => Math.max(0, current - 1));
            } else if (event.key === "Enter") {
              event.preventDefault();
              go(active);
            }
          }}
          placeholder="Search forms, events, reference numbers…"
          aria-label="Search"
          className="h-12 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] pl-10 pr-4 text-[15px] outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
        />
        {loading ? <Loader2 className="absolute right-3.5 top-1/2 size-4 -translate-y-1/2 animate-spin text-teal-700" /> : null}
      </div>

      <div className="mt-3 max-h-80 overflow-y-auto" role="listbox" aria-label="Results">
        {query.trim().length >= 2 && !loading && items.length === 0 ? (
          <p className="px-2 py-8 text-center text-sm text-[var(--muted)]">No matches for “{query.trim()}”.</p>
        ) : null}
        {items.map((item, index) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              role="option"
              aria-selected={index === active}
              onMouseEnter={() => setActive(index)}
              onClick={() => go(index)}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition ${
                index === active ? "bg-teal-50 text-teal-900 dark:bg-teal-400/10 dark:text-teal-100" : "hover:bg-black/[0.03] dark:hover:bg-white/5"
              }`}
            >
              <Icon className="size-4 shrink-0 text-teal-700 dark:text-teal-300" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{item.label}</span>
                <span className="block truncate text-[11px] text-[var(--muted)]">{item.hint}</span>
              </span>
              <ArrowRight className="size-3.5 shrink-0 text-[var(--muted)]" />
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-[var(--border)] pt-3 text-[10px] uppercase tracking-wide text-[var(--muted)]">
        <span>↑ ↓ to move · Enter to open</span>
        <span>Esc to close</span>
      </div>
    </Dialog>
  );
}
