"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  CalendarDays,
  CheckCircle2,
  Inbox,
  Loader2,
  MessageCircle,
  Phone,
  Plus,
  RefreshCw,
  TrendingUp,
} from "lucide-react";
import { Button, EmptyState, PageHeader, Segmented, Skeleton } from "@/components/ui/primitives";
import { Counter, Reveal } from "@/components/ui/motion";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { cn, statusTone, formatDateTime, timeAgo, waLink, telLink } from "@/lib/utils";
import { STATUS_LABELS, type SubmissionStatus } from "@/lib/config";
import { Organogram } from "./organogram";
import { AnalyticsView } from "./analytics-view";

const SubmissionsArea = dynamic(() => import("./charts").then((mod) => mod.SubmissionsArea), {
  ssr: false,
  loading: () => <Skeleton className="h-[220px] w-full" />,
});
const StatusDonut = dynamic(() => import("./charts").then((mod) => mod.StatusDonut), {
  ssr: false,
  loading: () => <Skeleton className="h-[200px] w-full rounded-full" />,
});

interface Stats {
  totals: {
    events: number;
    forms: number;
    publishedForms: number;
    responses: number;
    today: number;
    week: number;
    month: number;
    completionRate: number;
    confirmedRate: number;
  };
  series: { date: string; label: string; count: number }[];
  byStatus: { status: SubmissionStatus; count: number }[];
  funnel: { id: string; title: string; views: number; starts: number; submits: number }[];
  heatmap: { date: string; count: number }[];
  recent: {
    id: string;
    refNo: string;
    status: SubmissionStatus;
    createdAt: string;
    school: string;
    person: string;
    phone: string;
    formTitle: string;
    eventName: string;
  }[];
  organogram: {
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
  };
  rangeDays: number;
  generatedAt: string;
}

const STATUS_COLORS: Record<SubmissionStatus, string> = {
  new: "#2B7BA8",
  reviewed: "#D9A441",
  confirmed: "#0F5C5A",
  rejected: "#B3122D",
};

function Heatmap({ data }: { data: { date: string; count: number }[] }) {
  const max = Math.max(1, ...data.map((entry) => entry.count));
  const weeks: { date: string; count: number }[][] = [];
  let current: { date: string; count: number }[] = [];
  if (data.length > 0) {
    const firstDay = new Date(`${data[0].date}T00:00:00`).getDay();
    for (let i = 0; i < firstDay; i += 1) current.push({ date: "", count: -1 });
  }
  for (const entry of data) {
    current.push(entry);
    if (current.length === 7) {
      weeks.push(current);
      current = [];
    }
  }
  if (current.length > 0) {
    while (current.length < 7) current.push({ date: "", count: -1 });
    weeks.push(current);
  }

  return (
    <div className="overflow-x-auto pb-1">
      <div className="flex gap-1" style={{ minWidth: weeks.length * 14 }}>
        {weeks.map((week, weekIndex) => (
          <div key={weekIndex} className="flex flex-col gap-1">
            {week.map((day, dayIndex) => {
              if (day.count < 0) return <span key={dayIndex} className="size-3 rounded-[3px] bg-transparent" />;
              const intensity = day.count === 0 ? 0 : 0.18 + (day.count / max) * 0.82;
              return (
                <span
                  key={dayIndex}
                  title={`${day.date}: ${day.count} response${day.count === 1 ? "" : "s"}`}
                  className="size-3 rounded-[3px] ring-1 ring-inset ring-black/[0.03]"
                  style={{ backgroundColor: day.count === 0 ? "var(--surface-muted)" : `rgba(15, 92, 90, ${intensity})` }}
                />
              );
            })}
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center justify-end gap-1 text-[9px] text-[var(--muted)]">
        <span>Less</span>
        {[0.1, 0.3, 0.55, 0.78, 1].map((opacity) => (
          <span key={opacity} className="size-2.5 rounded-[2px]" style={{ backgroundColor: `rgba(15, 92, 90, ${opacity})` }} />
        ))}
        <span>More</span>
      </div>
    </div>
  );
}

function ChartEmpty({ label }: { label: string }) {
  return (
    <div className="flex h-[150px] items-center justify-center rounded-xl border border-dashed border-[var(--border)] px-4 text-center">
      <p className="max-w-[260px] text-xs leading-relaxed text-[var(--muted)]">{label}</p>
    </div>
  );
}

export function Dashboard() {
  const [range, setRange] = useState("30");
  const [tab, setTab] = useState<"summary" | "insights">("summary");
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (nextRange: string, background = false) => {
    if (background) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/stats?range=${nextRange}`, { cache: "no-store" });
      const payload = (await response.json()) as { ok: true; data: Stats } | { ok: false; error: { message: string } };
      if (!response.ok || !payload.ok) throw new Error(!payload.ok ? payload.error.message : "Something went wrong.");
      setStats(payload.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load(range);
  }, [range, load]);

  if (loading && !stats) {
    return (
      <div>
        <PageHeader kicker="Overview" title="The association at a glance" description="Loading the latest picture…" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-[108px]" />
          ))}
        </div>
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-[320px] lg:col-span-2" />
          <Skeleton className="h-[320px]" />
        </div>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-[260px]" />
          <Skeleton className="h-[260px]" />
        </div>
      </div>
    );
  }

  if (error && !stats) {
    return (
      <div>
        <PageHeader kicker="Overview" title="The association at a glance" />
        <EmptyState
          title="We could not load the overview"
          description="Something went wrong. Please check your connection and try again."
          action={
            <Button onClick={() => void load(range)} icon={<RefreshCw className="size-4" />}>
              Try again
            </Button>
          }
        />
      </div>
    );
  }

  if (!stats) return null;

  const hasData = stats.totals.responses > 0;
  const maxFunnel = Math.max(1, ...stats.funnel.map((entry) => entry.views));

  return (
    <div>
      <PageHeader
        kicker="Overview"
        title="The association at a glance"
        description={`Updated ${formatDateTime(stats.generatedAt)}`}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => void load(range, true)} loading={refreshing} icon={<RefreshCw className="size-3.5" />}>
              Refresh
            </Button>
            <Link
              href="/admin/forms/new"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-teal-700 px-3 text-xs font-semibold text-white transition hover:bg-teal-800 dark:bg-teal-400 dark:text-teal-950"
            >
              <Plus className="size-3.5" /> New form
            </Link>
          </>
        }
      />

      <div className="mb-4 inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-0.5" role="tablist" aria-label="Overview sections">
        {[
          { value: "summary" as const, label: "Summary" },
          { value: "insights" as const, label: "Insights" },
        ].map((entry) => (
          <button
            key={entry.value}
            type="button"
            role="tab"
            aria-selected={tab === entry.value}
            onClick={() => setTab(entry.value)}
            className={cn(
              "rounded-md px-3 py-1.5 text-xs font-semibold transition",
              tab === entry.value
                ? "bg-[var(--surface)] text-teal-800 shadow-sm dark:text-teal-200"
                : "text-[var(--muted)] hover:text-[var(--foreground)]",
            )}
          >
            {entry.label}
          </button>
        ))}
      </div>

      {tab === "insights" ? (
        <ErrorBoundary label="Insights">
          <AnalyticsView embedded />
        </ErrorBoundary>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard label="Responses" value={stats.totals.responses} icon={<Inbox className="size-4" />} accent="teal" hint={`${stats.totals.confirmedRate}% confirmed`} />
            <KpiCard label="Today" value={stats.totals.today} icon={<TrendingUp className="size-4" />} accent="gold" hint="Since midnight" />
            <KpiCard label="This week" value={stats.totals.week} icon={<CalendarDays className="size-4" />} accent="sky" hint="Last seven days" />
            <KpiCard label="Open forms" value={stats.totals.publishedForms} icon={<CheckCircle2 className="size-4" />} accent="emerald" hint={`${stats.totals.forms} ${stats.totals.forms === 1 ? "form" : "forms"} in total`} />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            <section className="surface p-4 lg:col-span-2">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-serif text-lg">Responses over time</h2>
                  <p className="text-[11px] text-[var(--muted)]">Daily submissions</p>
                </div>
                <Segmented
                  ariaLabel="Chart range"
                  value={range}
                  onChange={(value) => setRange(value)}
                  options={[
                    { value: "7", label: "7 days" },
                    { value: "30", label: "30 days" },
                    { value: "90", label: "90 days" },
                  ]}
                />
              </div>
              <ErrorBoundary label="The responses chart">
                {hasData ? <SubmissionsArea data={stats.series} /> : <ChartEmpty label="No responses yet. Share the form link to get started." />}
              </ErrorBoundary>
            </section>

            <section className="surface p-4">
              <h2 className="font-serif text-lg">Response status</h2>
              <p className="mb-1 text-[11px] text-[var(--muted)]">Every response, colour-coded</p>
              <ErrorBoundary label="The status chart">
                <StatusDonut data={stats.byStatus} />
              </ErrorBoundary>
              <ul className="mt-2 space-y-1.5">
                {stats.byStatus.map((entry) => (
                  <li key={entry.status} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-[var(--muted)]">
                      <span className="size-2 rounded-full" style={{ backgroundColor: STATUS_COLORS[entry.status] }} />
                      {STATUS_LABELS[entry.status]}
                    </span>
                    <span className="font-semibold tabular-nums">{entry.count}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-5">
            <section className="surface p-4 lg:col-span-3">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-serif text-lg">Latest responses</h2>
                <Link href="/admin/responses" className="text-[11px] font-semibold text-teal-700 hover:underline dark:text-teal-300">
                  View all →
                </Link>
              </div>
              {stats.recent.length === 0 ? (
                <ChartEmpty label="No responses yet. Share your form link to get started." />
              ) : (
                <ErrorBoundary label="The latest responses">
                  <ul className="divide-y divide-[var(--border)]">
                    {stats.recent.map((entry) => {
                      const wa = waLink(entry.phone);
                      const tel = telLink(entry.phone);
                      return (
                        <li key={entry.id} className="flex items-center gap-3 py-2.5">
                          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-teal-50 text-[10px] font-bold text-teal-800 dark:bg-teal-400/10 dark:text-teal-200">
                            {entry.school ? entry.school.slice(0, 2).toUpperCase() : "VF"}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[12px] font-semibold">{entry.school || entry.person || entry.refNo}</p>
                            <p className="truncate text-[10px] text-[var(--muted)]">
                              {entry.refNo} · {entry.formTitle} · {timeAgo(entry.createdAt)}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            {wa ? (
                              <a href={wa} target="_blank" rel="noreferrer noopener" aria-label={`WhatsApp ${entry.refNo}`} className="rounded-md p-1.5 text-emerald-700 transition hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-400/10">
                                <MessageCircle className="size-3.5" />
                              </a>
                            ) : null}
                            {tel ? (
                              <a href={tel} aria-label={`Call ${entry.refNo}`} className="rounded-md p-1.5 text-[var(--muted)] transition hover:bg-black/5 dark:hover:bg-white/10">
                                <Phone className="size-3.5" />
                              </a>
                            ) : null}
                            <span className={cn("rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ring-1 ring-inset", statusTone(entry.status))}>
                              {STATUS_LABELS[entry.status]}
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </ErrorBoundary>
              )}
            </section>

            <div className="lg:col-span-2">
              <ErrorBoundary label="The organogram">
                <Organogram data={stats.organogram} compact />
              </ErrorBoundary>
            </div>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <section className="surface p-4">
              <h2 className="font-serif text-lg">Registration funnel</h2>
              <p className="mb-3 text-[11px] text-[var(--muted)]">Views → starts → responses</p>
              <ErrorBoundary label="The funnel">
                {stats.funnel.length === 0 ? (
                  <ChartEmpty label="Funnel data appears once a form is opened." />
                ) : (
                  <div className="space-y-4">
                    {stats.funnel.slice(0, 3).map((entry) => (
                      <div key={entry.id}>
                        <p className="mb-1.5 truncate text-[11px] font-semibold">{entry.title}</p>
                        {[
                          { label: "Views", value: entry.views, color: "#2B7BA8" },
                          { label: "Starts", value: entry.starts, color: "#D9A441" },
                          { label: "Responses", value: entry.submits, color: "#0F5C5A" },
                        ].map((stage) => (
                          <div key={stage.label} className="mb-1 flex items-center gap-2">
                            <span className="w-16 text-[9px] uppercase tracking-wide text-[var(--muted)]">{stage.label}</span>
                            <span className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--surface-muted)]">
                              <span
                                className="block h-full rounded-full transition-[width] duration-700"
                                style={{ width: `${Math.max(2, Math.round((stage.value / maxFunnel) * 100))}%`, backgroundColor: stage.color }}
                              />
                            </span>
                            <span className="w-8 text-right text-[10px] font-semibold tabular-nums">{stage.value}</span>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </ErrorBoundary>
            </section>

            <section className="surface p-4">
              <h2 className="font-serif text-lg">Response activity</h2>
              <p className="mb-3 text-[11px] text-[var(--muted)]">Last 90 days</p>
              <ErrorBoundary label="The activity heatmap">
                <Heatmap data={stats.heatmap} />
              </ErrorBoundary>
              <div className="mt-4 flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/50 p-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">Today</p>
                  <p className="mt-0.5 font-serif text-2xl text-teal-800 dark:text-teal-300">
                    <Counter value={stats.totals.today} /> <span className="font-sans text-sm text-[var(--muted)]">responses</span>
                  </p>
                </div>
                <p className="text-right text-[11px] text-[var(--muted)]">
                  {stats.totals.week} this week
                  <br />
                  {stats.totals.month} in 30 days
                </p>
              </div>
            </section>
          </div>

          <p className="mt-5 flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-[var(--muted)]">
            {refreshing ? <Loader2 className="size-3 animate-spin" /> : <span className="size-1.5 rounded-full bg-emerald-500" />}
            {refreshing ? "Refreshing" : "Live data"}
          </p>
        </>
      )}
    </div>
  );
}

function KpiCard({
  label,
  value,
  hint,
  icon,
  suffix = "",
  accent,
}: {
  label: string;
  value: number;
  hint: string;
  icon: React.ReactNode;
  suffix?: string;
  accent: "teal" | "gold" | "sky" | "emerald";
}) {
  const accents = {
    teal: "bg-teal-50 text-teal-700 dark:bg-teal-400/10 dark:text-teal-300",
    gold: "bg-gold-50 text-gold-700 dark:bg-gold-400/10 dark:text-gold-300",
    sky: "bg-sky-50 text-sky-700 dark:bg-sky-400/10 dark:text-sky-300",
    emerald: "bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300",
  };
  return (
    <Reveal className="surface p-4">
      <div className="flex items-start justify-between">
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">{label}</p>
        <span className={cn("flex size-7 items-center justify-center rounded-lg", accents[accent])}>{icon}</span>
      </div>
      <p className="mt-2 font-serif text-3xl text-[var(--foreground)]">
        <Counter value={value} suffix={suffix} />
      </p>
      <p className="mt-1 text-[10px] text-[var(--muted)]">{hint}</p>
    </Reveal>
  );
}
