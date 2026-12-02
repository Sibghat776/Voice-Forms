"use client";

import { useEffect, useState } from "react";
import { PageHeader, Skeleton } from "@/components/ui/primitives";
import { Organogram, type OrganogramData } from "./organogram";

interface StatsShape {
  totals: { events: number; forms: number; responses: number };
  organogram: OrganogramData;
}

export function OrganogramPage() {
  const [data, setData] = useState<OrganogramData | null>(null);
  const [totals, setTotals] = useState<StatsShape["totals"] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch("/api/admin/stats?range=30", { cache: "no-store" });
        const payload = (await response.json()) as { ok: true; data: StatsShape } | { ok: false; error: { message: string } };
        if (!response.ok || !payload.ok) throw new Error(!payload.ok ? payload.error.message : "Could not load the organogram.");
        if (!cancelled) {
          setData(payload.data.organogram);
          setTotals(payload.data.totals);
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load the organogram.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div>
      <PageHeader
        kicker="Structure"
        title="The platform organogram"
        description="Platform → events → forms → response status. Expand a capsule to drill down; use the zoom controls for a wider view. On smaller screens the tree becomes a stacked accordion."
      />

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-400/20 dark:bg-rose-400/10 dark:text-rose-200">
          {error}
        </div>
      ) : !data ? (
        <div className="space-y-3">
          <Skeleton className="h-24" />
          <Skeleton className="h-64" />
          <Skeleton className="h-40" />
        </div>
      ) : (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-3">
            {[
              { label: "Events", value: totals?.events ?? 0 },
              { label: "Forms", value: totals?.forms ?? 0 },
              { label: "Responses", value: totals?.responses ?? 0 },
            ].map((item) => (
              <div key={item.label} className="surface flex items-baseline justify-between p-4">
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">{item.label}</span>
                <span className="font-serif text-3xl text-teal-800 dark:text-teal-300">{item.value}</span>
              </div>
            ))}
          </div>
          <Organogram data={data} />
          <p className="mt-4 text-xs leading-relaxed text-[var(--muted)]">
            Capsules are live links: open an event for its detail page, a form to edit it, or a status capsule to filter
            responses. Counts refresh whenever this page is opened.
          </p>
        </>
      )}
    </div>
  );
}
