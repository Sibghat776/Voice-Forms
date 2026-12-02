"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { BarChart3, Download, Eye, FileText, Loader2, MousePointerClick, Percent } from "lucide-react";
import { EmptyState, PageHeader, Select, Skeleton } from "@/components/ui/primitives";
import { STATUS_LABELS, type SubmissionStatus } from "@/lib/config";
import { cn, formatDate } from "@/lib/utils";

const SubmissionsArea = dynamic(() => import("./charts").then((mod) => mod.SubmissionsArea), {
  ssr: false,
  loading: () => <Skeleton className="h-[220px] w-full" />,
});
const StatusDonut = dynamic(() => import("./charts").then((mod) => mod.StatusDonut), {
  ssr: false,
  loading: () => <Skeleton className="h-[200px] w-full rounded-full" />,
});
const PeakHoursChart = dynamic(() => import("./charts").then((mod) => mod.PeakHoursChart), {
  ssr: false,
  loading: () => <Skeleton className="h-[180px] w-full" />,
});
const ChoiceBarChart = dynamic(() => import("./charts").then((mod) => mod.ChoiceBarChart), {
  ssr: false,
  loading: () => <Skeleton className="h-[160px] w-full" />,
});

interface FieldStat {
  fieldId: string;
  label: string;
  type: string;
  answered: number;
  completion: number;
  options: { label: string; value: string; count: number }[];
  values: { value: string; count: number }[];
}

interface Analytics {
  forms: { id: string; title: string; slug: string }[];
  form: { id: string; title: string; slug: string; eventName: string } | null;
  total: number;
  byStatus: { status: SubmissionStatus; count: number }[];
  byDay: { date: string; count: number }[];
  peakHours: { hour: number; count: number }[];
  devices: { name: string; count: number }[];
  fields: FieldStat[];
  funnel: { views: number; starts: number; submits: number };
}

export function AnalyticsView() {
  const [data, setData] = useState<Analytics | null>(null);
  const [formId, setFormId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const response = await fetch(`/api/admin/analytics${formId ? `?formId=${formId}` : ""}`, { cache: "no-store" });
        const payload = (await response.json()) as { ok: true; data: Analytics } | { ok: false; error: { message: string } };
        if (!response.ok || !payload.ok) throw new Error(!payload.ok ? payload.error.message : "Could not load analytics.");
        if (!cancelled) {
          setData(payload.data);
          if (!formId && payload.data.form) setFormId(payload.data.form.id);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load analytics.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [formId]);

  const series = useMemo(
    () => (data?.byDay ?? []).map((entry) => ({ label: formatDate(entry.date, "d MMM"), count: entry.count })),
    [data],
  );

  const completion = data && data.funnel.views > 0 ? Math.round((data.funnel.submits / data.funnel.views) * 100) : 0;
  const maxFunnel = Math.max(1, data?.funnel.views ?? 1);

  return (
    <div>
      <PageHeader
        kicker="Analytics"
        title="What the responses are telling us"
        description="Field-level breakdowns, peak hours and the full visitors-to-submissions funnel, per form."
        actions={
          data?.form ? (
            <>
              <a
                href={`/api/admin/analytics/export?format=csv&formId=${data.form.id}`}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] px-3 text-xs font-semibold transition hover:border-teal-500"
              >
                <Download className="size-3.5" /> CSV summary
              </a>
              <a
                href={`/api/admin/analytics/export?format=pdf&formId=${data.form.id}`}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal-700 px-3 text-xs font-semibold text-white dark:bg-teal-400 dark:text-teal-950"
              >
                <FileText className="size-3.5" /> PDF summary
              </a>
            </>
          ) : null
        }
      />

      {data && data.forms.length > 0 ? (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <label htmlFor="analytics-form" className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">
            Form
          </label>
          <Select id="analytics-form" value={formId} onChange={(event) => setFormId(event.target.value)} className="h-9 max-w-md text-sm">
            {data.forms.map((form) => (
              <option key={form.id} value={form.id}>
                {form.title}
              </option>
            ))}
          </Select>
          {loading ? <Loader2 className="size-4 animate-spin text-teal-700" /> : null}
        </div>
      ) : null}

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-400/20 dark:bg-rose-400/10 dark:text-rose-200">
          {error}
        </div>
      ) : !data || (loading && !data.form) ? (
        <div className="grid gap-3 sm:grid-cols-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-64 sm:col-span-3" />
          <Skeleton className="h-64" />
        </div>
      ) : !data.form ? (
        <EmptyState title="No forms to analyse" description="Create and publish a form to collect analytics data." />
      ) : (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: "Responses", value: data.total, icon: BarChart3 },
              { label: "Form views", value: data.funnel.views, icon: Eye },
              { label: "Started filling", value: data.funnel.starts, icon: MousePointerClick },
              { label: "Completion", value: `${completion}%`, icon: Percent },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="surface flex items-center gap-3 p-4">
                  <span className="flex size-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-400/10 dark:text-teal-300">
                    <Icon className="size-4" />
                  </span>
                  <div>
                    <p className="font-serif text-2xl leading-none">{item.value}</p>
                    <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">{item.label}</p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <section className="surface p-4 lg:col-span-2">
              <h2 className="font-serif text-lg">Responses over 90 days</h2>
              <p className="mb-2 text-[11px] text-[var(--muted)]">{data.form.title} · {data.form.eventName}</p>
              {data.total > 0 ? <SubmissionsArea data={series} height={230} /> : <Empty label="No responses yet." />}
            </section>

            <section className="surface p-4">
              <h2 className="font-serif text-lg">Status</h2>
              <StatusDonut data={data.byStatus} />
              <ul className="mt-1 space-y-1">
                {data.byStatus.map((entry) => (
                  <li key={entry.status} className="flex justify-between text-[11px] text-[var(--muted)]">
                    <span>{STATUS_LABELS[entry.status]}</span>
                    <span className="font-semibold text-[var(--foreground)]">{entry.count}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            <section className="surface p-4 lg:col-span-2">
              <h2 className="font-serif text-lg">Peak submission hours</h2>
              <p className="mb-1 text-[11px] text-[var(--muted)]">Local time (Asia/Karachi)</p>
              {data.total > 0 ? <PeakHoursChart data={data.peakHours} /> : <Empty label="Hourly data appears after the first response." />}
            </section>

            <section className="surface p-4">
              <h2 className="font-serif text-lg">Devices</h2>
              <p className="mb-3 text-[11px] text-[var(--muted)]">Browser family, from the request user agent</p>
              {data.devices.length === 0 ? (
                <Empty label="No device data yet." />
              ) : (
                <div className="space-y-3">
                  {data.devices.map((device) => (
                    <div key={device.name}>
                      <div className="flex justify-between text-[11px]">
                        <span className="font-medium capitalize">{device.name}</span>
                        <span className="text-[var(--muted)]">{device.count}</span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-[var(--surface-muted)]">
                        <div
                          className="h-full rounded-full bg-teal-600"
                          style={{ width: `${Math.round((device.count / Math.max(1, data.total)) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <div className="mt-5 border-t border-[var(--border)] pt-3">
                <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">Funnel</h3>
                {[
                  { label: "Views", value: data.funnel.views, color: "#2B7BA8" },
                  { label: "Starts", value: data.funnel.starts, color: "#D9A441" },
                  { label: "Submissions", value: data.funnel.submits, color: "#0F5C5A" },
                ].map((stage) => (
                  <div key={stage.label} className="mt-2">
                    <div className="flex justify-between text-[10px] text-[var(--muted)]">
                      <span>{stage.label}</span>
                      <span>{stage.value}</span>
                    </div>
                    <div className="mt-0.5 h-2 overflow-hidden rounded-full bg-[var(--surface-muted)]">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${Math.max(2, Math.round((stage.value / maxFunnel) * 100))}%`, backgroundColor: stage.color }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <section className="surface mt-4 p-4">
            <h2 className="font-serif text-lg">Field-level breakdown</h2>
            <p className="mb-3 text-[11px] text-[var(--muted)]">Completion for every field; choice answers distributed.</p>
            {data.fields.length === 0 ? (
              <Empty label="This form has no data fields yet." />
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {data.fields.map((field) => (
                  <div key={field.fieldId} className="rounded-xl border border-[var(--border)] p-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[12px] font-semibold">{field.label}</p>
                      <span className="shrink-0 rounded-full bg-[var(--surface-muted)] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[var(--muted)]">
                        {field.type.replace("_", " ")}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--surface-muted)]">
                        <div className={cn("h-full rounded-full", field.completion === 100 ? "bg-emerald-500" : "bg-teal-600")} style={{ width: `${field.completion}%` }} />
                      </div>
                      <span className="text-[10px] tabular-nums text-[var(--muted)]">{field.completion}%</span>
                    </div>
                    <p className="mt-1 text-[10px] text-[var(--muted)]">
                      {field.answered} of {data.total} responses answered
                    </p>
                    {field.options.length > 0 ? (
                      <div className="mt-2">
                        <ChoiceBarChart data={field.options.map((option) => ({ label: option.label, count: option.count })).filter((option) => option.count > 0)} />
                      </div>
                    ) : field.values.length > 0 ? (
                      <ul className="mt-2 space-y-0.5">
                        {field.values.slice(0, 5).map((value) => (
                          <li key={value.value} className="flex justify-between text-[11px]">
                            <span className="truncate pr-2 text-[var(--muted)]">{value.value}</span>
                            <span className="font-semibold">{value.count}</span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function Empty({ label }: { label: string }) {
  return (
    <div className="flex h-[140px] items-center justify-center rounded-xl border border-dashed border-[var(--border)] px-4 text-center">
      <p className="max-w-[220px] text-xs leading-relaxed text-[var(--muted)]">{label}</p>
    </div>
  );
}
