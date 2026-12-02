"use client";

import { useEffect, useState } from "react";
import { Database, Download, FileJson, FileSpreadsheet, FileText, ShieldCheck, Users } from "lucide-react";
import { PageHeader, Select, Skeleton, Badge } from "@/components/ui/primitives";

interface FormOption {
  id: string;
  title: string;
  eventName: string;
  responseCount: number;
}

export function ExportsView() {
  const [forms, setForms] = useState<FormOption[] | null>(null);
  const [formId, setFormId] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const response = await fetch("/api/admin/forms", { cache: "no-store" });
        const payload = (await response.json()) as { ok: true; data: { forms: FormOption[] } } | { ok: false };
        if (response.ok && payload.ok) {
          setForms(payload.data.forms);
          if (payload.data.forms[0]) setFormId(payload.data.forms[0].id);
        } else {
          setForms([]);
        }
      } catch {
        setForms([]);
      }
    })();
  }, []);

  const selected = forms?.find((form) => form.id === formId) ?? null;
  const query = formId ? `?formId=${formId}` : "";

  const cards = [
    {
      icon: FileText,
      title: "Filled form report (PDF)",
      description:
        "A formal report with a cover page, status summary and a paginated table. Contact numbers become clickable WhatsApp links. Best for printing and sharing with the committee.",
      href: `/api/admin/exports/pdf${query}`,
      cta: "Download PDF report",
      tone: "teal" as const,
      detail: "Up to 2,000 responses",
    },
    {
      icon: FileSpreadsheet,
      title: "Responses spreadsheet (CSV)",
      description:
        "Every answer, one row per response, with spreadsheet-formula protection applied. Opens in Excel, Sheets or Numbers.",
      href: `/api/admin/exports/csv${query}`,
      cta: "Download CSV",
      tone: "gold" as const,
      detail: "Up to 5,000 responses",
    },
    {
      icon: Users,
      title: "Contacts (VCF)",
      description:
        "A phone-address-book file containing the school name, contact person and mobile number from each response. Import into any phone or CRM.",
      href: `/api/admin/exports/vcf${query}`,
      cta: "Download contacts",
      tone: "navy" as const,
      detail: "Only valid Pakistani mobiles",
    },
    {
      icon: FileJson,
      title: "Complete platform backup (JSON)",
      description:
        "Events, forms, settings, themes and every response in a single file. Use this before large deletions, or as a long-term archive. Keep it private.",
      href: "/api/admin/exports/json",
      cta: "Download full backup",
      tone: "crimson" as const,
      detail: "Up to 5,000 responses",
    },
  ];

  return (
    <div>
      <PageHeader
        kicker="Exports"
        title="Take the data with you"
        description="Every export is generated on the server, respects the same validation rules and is recorded in the activity log."
      />

      <div className="surface mb-4 flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <label htmlFor="export-form" className="mb-1 block text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
            Form
          </label>
          {forms === null ? (
            <Skeleton className="h-10 w-full max-w-md" />
          ) : (
            <Select id="export-form" value={formId} onChange={(event) => setFormId(event.target.value)} className="max-w-md">
              <option value="">All responses (mixed forms)</option>
              {forms.map((form) => (
                <option key={form.id} value={form.id}>
                  {form.eventName} — {form.title}
                </option>
              ))}
            </Select>
          )}
        </div>
        {selected ? (
          <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
            <Badge tone="teal">{selected.responseCount} responses</Badge>
            <span className="hidden sm:inline">ready to export</span>
          </div>
        ) : null}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {cards.map((card) => {
          const Icon = card.icon;
          const tones = {
            teal: "bg-teal-50 text-teal-700 dark:bg-teal-400/10 dark:text-teal-300",
            gold: "bg-gold-50 text-gold-700 dark:bg-gold-400/10 dark:text-gold-300",
            navy: "bg-blue-50 text-blue-800 dark:bg-blue-400/10 dark:text-blue-300",
            crimson: "bg-rose-50 text-rose-700 dark:bg-rose-400/10 dark:text-rose-300",
          };
          return (
            <article key={card.title} className="surface flex flex-col p-4">
              <span className={`flex size-10 items-center justify-center rounded-xl ${tones[card.tone]}`}>
                <Icon className="size-5" />
              </span>
              <h2 className="mt-3 font-serif text-lg">{card.title}</h2>
              <p className="mt-1 flex-1 text-[12px] leading-relaxed text-[var(--muted)]">{card.description}</p>
              <div className="mt-3 flex items-center justify-between border-t border-[var(--border)] pt-3">
                <span className="text-[10px] uppercase tracking-wide text-[var(--muted)]">{card.detail}</span>
                <a
                  href={card.href}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal-700 px-3 text-xs font-semibold text-white transition hover:bg-teal-800 dark:bg-teal-400 dark:text-teal-950"
                >
                  <Download className="size-3.5" /> {card.cta}
                </a>
              </div>
            </article>
          );
        })}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="surface flex items-start gap-3 p-4">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-emerald-600" />
          <div>
            <h3 className="text-sm font-semibold">Safety built into every download</h3>
            <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
              CSV cells are neutralised against formula injection. PDFs embed fonts and images. Downloads require an
              active admin session and are rate-limited.
            </p>
          </div>
        </div>
        <div className="surface flex items-start gap-3 p-4">
          <Database className="mt-0.5 size-5 shrink-0 text-teal-700 dark:text-teal-300" />
          <div>
            <h3 className="text-sm font-semibold">Restoring a backup</h3>
            <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
              The JSON backup is a readable archive. Restoring is a deliberate, manual operation through the database
              console — the platform never imports untrusted data automatically.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
