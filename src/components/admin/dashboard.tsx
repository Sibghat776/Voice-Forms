"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  FileText,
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
import { cn, statusTone, formatDateTime, timeAgo, waLink, telLink } from "@/lib/utils";
import { STATUS_LABELS, type SubmissionStatus } from "@/lib/config";
import { Organogram } from "./organogram";

const SubmissionsArea = dynamic(() => import("./charts").then((mod) => mod.SubmissionsArea), {
  ssr: false,
  loading: () => <Skeleton className="h-[240px] w-full" />,
});
const StatusDonut = dynamic(() => import("./charts").then((mod) => mod.StatusDonut), {
  ssr: false,
  loading: () => <Skeleton className="h-[220px] w-full rounded-full" />,
});
const FormBarChart = dynamic(() => import("./charts").then((mod) => mod.FormBarChart), {
  ssr: false,
  loading: () => <Skeleton className="h-[240px] w-full" />,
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
  byForm: { id: string; title: string; eventName: string; count: number }[];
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
  bev: { id: string; name: string; slug: string; status: string; formCount: number; responseCount: number; cap: number | null }[];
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

function ProgressRing({ percent, size = 54 }: { percent: number; size?: number }) {
  const radius = (size - 7) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(100, Math.max(0, percent)) / 100) * circumference;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden className="-rotate-90">
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--border)" strokeWidth={5} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="url(#ringGradient)"
        strokeWidth={5}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        className="transition-[stroke-dashoffset] duration-700"
      />
      <defs>
        <linearGradient id="ringGradient" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0F5C5A" />
          <stop offset="100%" stopColor="#D9A441" />
        </linearGradient>
      </defs>
    </svg>
  );
}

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

export function Dashboard() {
  const [range, setRange] = useState("30");
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (nextRange: string, background = false) => {
      if (background) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const response = await fetch(`/api/admin/stats?range=${nextRange}`, { cache: "no-store" });
        const payload = (await response.json()) as { ok: true; data: Stats } | { ok: false; error: { message: string } };
        if (!response.ok || !payload.ok) throw new Error(!payload.ok ? payload.error.message : "Could not load statistics.");
        setStats(payload.data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load statistics.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [],
  );

  useEffect(() => {
    void load(range);
  }, [range, load]);

  if (loading && !stats) {
    return (
      <div>
        <PageHeader title="Command centre" description="Loading the association's live picture…" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-[112px]" />
          ))}
        </div>
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-[320px] lg:col-span-2" />
          <Skeleton className="h-[320px]" />
        </div>
        <Skeleton className="mt-4 h-[260px]" />
      </div>
    );
  }

  if (error && !stats) {
    return (
      <div>
        <PageHeader title="Command centre" description="The dashboard could not be loaded." />
        <EmptyState
          title="We could not load the dashboard"
          description={error}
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

  const maxFunnel = Math.max(1, ...stats.funnel.map((entry) => entry.views));
  const maxBev = Math.max(1, ...stats.bev.map((event) => event.responseCount));
  const hasData = stats.totals.responses > 0;

  return (
    <div>
      <PageHeader
        kicker="Command centre"
        title="The association at a glance"
        description={`Live from the database · updated ${formatDateTime(stats.generatedAt)}`}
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

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <KpiCard label="Total responses" value={stats.totals.responses} icon={<Inbox className="size-4" />} accent="teal" hint={`${stats.totals.confirmedRate}% confirmed`} />
        <KpiCard label="Received today" value={stats.totals.today} icon={<TrendingUp className="size-4" />} accent="gold" hint={`${stats.totals.week} in the last 7 days`} />
        <KpiCard label="Last 30 days" value={stats.totals.month} icon={<CalendarDays className="size-4" />} accent="sky" hint="Rolling window" />
        <KpiCard label="Completion rate" value={stats.totals.completionRate} suffix="%" icon={<CheckCircle2 className="size-4" />} accent="emerald" hint="Submits ÷ views" />
        <KpiCard label="Forms & events" value={stats.totals.forms} icon={<FileText className="size-4" />} accent="navy" hint={`${stats.totals.publishedForms} published · ${stats.totals.events} events`} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <section className="surface p-4 lg:col-span-2">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-lg">Responses over time</h2>
              <p className="text-[11px] text-[var(--muted)]">Daily submissions, Asia/Karachi</p>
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
          {hasData ? <SubmissionsArea data={stats.series} /> : <ChartEmpty label="No submissions yet. Share the first form to see the curve." />}
        </section>

        <section className="surface p-4">
          <div className="mb-1">
            <h2 className="font-serif text-lg">Status mix</h2>
            <p className="text-[11px] text-[var(--muted)]">Every response, colour-coded</p>
          </div>
          <StatusDonut data={stats.byStatus} />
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

      <section className="mt-4">
        <div className="mb-2 flex items-end justify-between">
          <div>
            <h2 className="font-serif text-lg">Bird&apos;s-eye view</h2>
            <p className="text-[11px] text-[var(--muted)]">Every event, with progress against its response goal</p>
          </div>
          <Link href="/admin/events" className="text-[11px] font-semibold text-teal-700 hover:underline dark:text-teal-300">
            All events →
          </Link>
        </div>
        {stats.bev.length === 0 ? (
          <EmptyState
            title="No events yet"
            description="Create an event, then add a form to start collecting responses."
            action={
              <Link href="/admin/events" className="inline-flex h-10 items-center rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white">
                Create an event
              </Link>
            }
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {stats.bev.map((event) => {
              const percent = event.cap ? Math.min(100, Math.round((event.responseCount / event.cap) * 100)) : Math.round((event.responseCount / maxBev) * 100);
              return (
                <Reveal key={event.id}>
                  <Link
                    href={`/admin/events/${event.id}`}
                    className="group surface flex items-center gap-4 p-4 transition hover:border-teal-400 hover:shadow-[var(--shadow-lifted)]"
                  >
                    <div className="relative shrink-0">
                      <ProgressRing percent={event.responseCount === 0 ? 0 : percent} />
                      <span className="absolute inset-0 flex items-center justify-center text-[11px] font-bold tabular-nums">
                        {event.responseCount === 0 ? "—" : `${percent}%`}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold text-[var(--foreground)]">{event.name}</p>
                      <p className="mt-0.5 text-[11px] text-[var(--muted)]">
                        {event.formCount} form{event.formCount === 1 ? "" : "s"} · {event.responseCount} responses
                        {event.cap ? ` · goal ${event.cap}` : ""}
                      </p>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--surface-muted)]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-teal-600 to-gold-400 transition-[width] duration-700"
                          style={{ width: `${Math.max(3, percent)}%` }}
                        />
                      </div>
                    </div>
                    <ArrowUpRight className="size-4 shrink-0 text-[var(--muted)] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </Link>
                </Reveal>
              );
            })}
          </div>
        )}
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <section className="surface p-4">
          <h2 className="font-serif text-lg">Responses per form</h2>
          <p className="mb-2 text-[11px] text-[var(--muted)]">Where attention is going</p>
          {stats.byForm.length > 0 ? <FormBarChart data={stats.byForm} /> : <ChartEmpty label="No forms yet." />}
        </section>

        <section className="surface p-4">
          <h2 className="font-serif text-lg">Registration funnel</h2>
          <p className="mb-3 text-[11px] text-[var(--muted)]">Views → starts → submissions</p>
          {stats.funnel.length === 0 ? (
            <ChartEmpty label="Funnel data appears once a form is opened." />
          ) : (
            <div className="space-y-4">
              {stats.funnel.slice(0, 4).map((entry) => (
                <div key={entry.id}>
                  <p className="mb-1.5 truncate text-[11px] font-semibold">{entry.title}</p>
                  {[
                    { label: "Views", value: entry.views, color: "#2B7BA8" },
                    { label: "Starts", value: entry.starts, color: "#D9A441" },
                    { label: "Submitted", value: entry.submits, color: "#0F5C5A" },
                  ].map((stage) => (
                    <div key={stage.label} className="mb-1 flex items-center gap-2">
                      <span className="w-14 text-[9px] uppercase tracking-wide text-[var(--muted)]">{stage.label}</span>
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
        </section>

        <section className="surface p-4">
          <h2 className="font-serif text-lg">Submission activity</h2>
          <p className="mb-3 text-[11px] text-[var(--muted)]">Last 90 days</p>
          <Heatmap data={stats.heatmap} />
          <div className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/50 p-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">Today</p>
            <p className="mt-0.5 font-serif text-2xl text-teal-800 dark:text-teal-300">
              <Counter value={stats.totals.today} /> <span className="text-sm font-sans text-[var(--muted)]">responses</span>
            </p>
            <p className="mt-1 text-[11px] text-[var(--muted)]">
              {stats.totals.week} this week · {stats.totals.month} in 30 days
            </p>
          </div>
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <section className="surface p-4 lg:col-span-3">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-serif text-lg">Latest responses</h2>
            <Link href="/admin/responses" className="text-[11px] font-semibold text-teal-700 hover:underline dark:text-teal-300">
              Open responses →
            </Link>
          </div>
          {stats.recent.length === 0 ? (
            <ChartEmpty label="No responses yet." />
          ) : (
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
                        <a
                          href={wa}
                          target="_blank"
                          rel="noreferrer noopener"
                          aria-label={`WhatsApp ${entry.refNo}`}
                          className="rounded-md p-1.5 text-emerald-700 transition hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-400/10"
                        >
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
          )}
        </section>

        <div className="lg:col-span-2">
          <Organogram data={stats.organogram} compact />
        </div>
      </div>

      <p className="mt-5 flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-[var(--muted)]">
        {refreshing ? <Loader2 className="size-3 animate-spin" /> : <span className="size-1.5 rounded-full bg-emerald-500" />}
        {refreshing ? "Refreshing" : "Live data"} · Only aggregate and operational data is shown here
      </p>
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
  accent: "teal" | "gold" | "sky" | "emerald" | "navy";
}) {
  const accents = {
    teal: "bg-teal-50 text-teal-700 dark:bg-teal-400/10 dark:text-teal-300",
    gold: "bg-gold-50 text-gold-700 dark:bg-gold-400/10 dark:text-gold-300",
    sky: "bg-sky-50 text-sky-700 dark:bg-sky-400/10 dark:text-sky-300",
    emerald: "bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300",
    navy: "bg-blue-50 text-blue-800 dark:bg-blue-400/10 dark:text-blue-300",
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

function ChartEmpty({ label }: { label: string }) {
  return (
    <div className="flex h-[160px] items-center justify-center rounded-xl border border-dashed border-[var(--border)] px-4 text-center">
      <p className="max-w-[240px] text-xs leading-relaxed text-[var(--muted)]">{label}</p>
    </div>
  );
}
