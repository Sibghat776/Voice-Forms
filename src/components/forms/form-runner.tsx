"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, Check, Download, Loader2, MessageCircle, RotateCcw, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  computeProgress,
  isFieldVisible,
  isInputField,
  validateAnswers,
  type FormField,
  type FormSettings,
  type FormTheme,
} from "@/lib/form-schema";
import { FieldRenderer } from "./field-renderer";
import { PublicFormHeader } from "./public-header";
import { TiltCard } from "@/components/ui/motion";
import { useToast } from "@/components/ui/toast";
import { Confetti } from "@/components/ui/motion";

export interface PublicFormData {
  id: string;
  slug: string;
  title: string;
  fields: FormField[];
  theme: FormTheme;
  settings: FormSettings;
}

interface SuccessData {
  id: string;
  refNo: string;
  receiptToken: string | null;
  allowReceipt: boolean;
  allowAnother: boolean;
  successMessage: string;
}

type Group = { key: string; fields: FormField[]; index?: number };

function buildGroups(fields: FormField[], answers: Record<string, unknown>): Group[] {
  const visible = fields.filter((f) => isFieldVisible(f, answers));
  const groups: Group[] = [];
  let number = 0;
  let i = 0;
  while (i < visible.length) {
    const field = visible[i];
    const next = visible[i + 1];
    if (!isInputField(field.type)) {
      groups.push({ key: field.id, fields: [field] });
      i += 1;
      continue;
    }
    if (field.type !== "repeater" && field.width !== "full" && next && isInputField(next.type) && next.type !== "repeater" && next.width !== "full") {
      number += 1;
      groups.push({ key: `${field.id}-${next.id}`, fields: [field, next], index: number });
      i += 2;
      continue;
    }
    number += 1;
    groups.push({ key: field.id, fields: [field], index: number });
    i += 1;
  }
  return groups;
}

export function FormRunner({
  form,
  eventName,
  preview = false,
}: {
  form: PublicFormData;
  eventName: string;
  preview?: boolean;
}) {
  const { toast } = useToast();
  const [answers, setAnswers] = useState<Record<string, unknown>>(() => {
    const initial: Record<string, unknown> = {};
    const seedDefaults = (fields: FormField[]) => {
      for (const field of fields) {
        if (field.type === "repeater") seedDefaults(field.fields ?? []);
        else if (field.defaultValue) initial[field.id] = field.defaultValue;
      }
    };
    seedDefaults(form.fields);
    return initial;
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<SuccessData | null>(null);
  const [honeypot, setHoneypot] = useState("");
  const [sessionId, setSessionId] = useState("");
  const startedAt = useRef(0);
  const startedRef = useRef(false);
  const topRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (preview) return;
    let id = "";
    try {
      id = localStorage.getItem("vf-session") ?? "";
      if (!id) {
        id = `s_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
        localStorage.setItem("vf-session", id);
      }
    } catch {
      id = `s_${Date.now().toString(36)}`;
    }
    setSessionId(id);
    startedAt.current = Date.now();
    void fetch(`/api/public/forms/${form.slug}/event`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "view", sessionId: id }),
    }).catch(() => undefined);
  }, [form.slug, preview]);

  const groups = useMemo(() => buildGroups(form.fields, answers), [form.fields, answers]);

  const requiredFields = useMemo(() => form.fields.filter((f) => f.required), [form.fields]);
  const progress = useMemo(() => computeProgress(requiredFields, answers), [requiredFields, answers]);
  const percent = progress.total === 0 ? 100 : progress.percent;

  const setAnswer = useCallback(
    (fieldId: string, value: unknown) => {
      setAnswers((current) => ({ ...current, [fieldId]: value }));
      setErrors((current) => {
        const next = { ...current };
        delete next[fieldId];
        for (const key of Object.keys(next)) {
          if (key.startsWith(`${fieldId}[`)) delete next[key];
        }
        return next;
      });
      if (!preview && !startedRef.current) {
        startedRef.current = true;
        void fetch(`/api/public/forms/${form.slug}/event`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "start", sessionId }),
        }).catch(() => undefined);
      }
    },
    [form.slug, preview, sessionId],
  );

  const focusFirstError = (errorMap: Record<string, string>) => {
    const firstKey = Object.keys(errorMap).find((key) => key !== "__consent");
    if (!firstKey) {
      const consentBox = document.getElementById("consent-box");
      consentBox?.focus();
      return;
    }
    const rootId = firstKey.split(/[.[]/)[0];
    const wrapper = document.querySelector<HTMLElement>(`[data-field-id="${rootId}"]`);
    const target = wrapper?.querySelector<HTMLElement>("input:not([type=hidden]), textarea, select, button");
    target?.focus();
    wrapper?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting || preview) return;
    if (!startedRef.current) {
      startedRef.current = true;
      void fetch(`/api/public/forms/${form.slug}/event`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "start", sessionId }),
      }).catch(() => undefined);
    }

    const validation = validateAnswers(form.fields, answers, {
      requireConsent: Boolean(form.settings.requireConsent),
      consent,
    });
    if (!validation.ok) {
      setErrors(validation.errors);
      toast("Please review the highlighted fields.", "error");
      focusFirstError(validation.errors);
      return;
    }

    setSubmitting(true);
    setErrors({});
    try {
      const response = await fetch(`/api/public/forms/${form.slug}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answers,
          consent,
          website: honeypot,
          elapsedMs: Date.now() - startedAt.current,
          sessionId,
        }),
      });
      const payload = (await response.json()) as
        | { ok: true; data: SuccessData }
        | { ok: false; error: { message: string; details?: Record<string, string> } };
      if (!response.ok || !payload.ok) {
        if (!payload.ok && payload.error.details) {
          setErrors(payload.error.details);
          focusFirstError(payload.error.details);
        }
        toast(!payload.ok ? payload.error.message : "Your response could not be submitted.", "error");
        setSubmitting(false);
        return;
      }
      setSuccess(payload.data);
      setSubmitting(false);
      window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    } catch {
      toast("We could not reach the server. Check your connection and try again.", "error");
      setSubmitting(false);
    }
  };

  const reset = () => {
    setSuccess(null);
    setAnswers({});
    setConsent(false);
    setErrors({});
    startedAt.current = Date.now();
    startedRef.current = false;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  };

  const whatsappHref = success
    ? `https://wa.me/?text=${encodeURIComponent(
        `My registration reference for ${form.theme.title || form.title} is ${success.refNo}.`,
      )}`
    : "#";

  const palette = { primary: "#0F5C5A", deep: "#0A3F3E" };

  return (
    <div className="relative min-h-dvh overflow-hidden mesh-bg">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(255,255,255,0.7),transparent_45%)] dark:bg-[radial-gradient(circle_at_50%_0%,rgba(255,255,255,0.04),transparent_45%)]" />
      <div className="relative mx-auto w-full max-w-3xl px-2 pb-10 pt-3 sm:px-4 sm:pt-6 lg:max-w-4xl">
        <div
          ref={topRef}
          className="relative rounded-lg border-2 p-1 shadow-[var(--shadow-deep)] sm:p-1.5"
          style={{
            borderColor: "var(--form-accent, #D9A441)",
            background: "linear-gradient(180deg, #FFFFFF 0%, #FCFAF4 100%)",
            ["--form-primary" as string]: palette.primary,
            ["--form-primary-deep" as string]: palette.deep,
            ["--form-accent" as string]: "#D9A441",
          }}
        >
          <div className="relative rounded-[4px] border border-teal-800/25 bg-white px-3 pb-6 pt-2 sm:px-7 sm:pb-8 sm:pt-3">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-1.5 rounded-sm border border-gold-400/25"
            />
            <div className="relative">
              <TiltCard intensity={2.5}>
                <PublicFormHeader theme={form.theme} />
              </TiltCard>

              <AnimatePresence mode="wait">
                {success ? (
                  <motion.div
                    key="success"
                    initial={reduce ? false : { opacity: 0, y: 18, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                    className="mt-6 rounded-2xl border border-teal-200 bg-gradient-to-b from-teal-50/80 to-white p-6 text-center shadow-[var(--shadow-soft)] dark:border-teal-400/20 dark:from-teal-400/5 dark:to-transparent sm:p-8"
                  >
                    <Confetti />
                    <motion.div
                      initial={reduce ? false : { scale: 0.5, rotate: -20 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: "spring", stiffness: 260, damping: 16, delay: 0.1 }}
                      className="mx-auto flex size-16 items-center justify-center rounded-full bg-teal-700 text-white shadow-[0_16px_36px_-16px_rgba(15,92,90,0.9)]"
                    >
                      <Check className="size-8" strokeWidth={3} />
                    </motion.div>
                    <h2 className="mt-4 font-serif text-2xl text-teal-950 dark:text-teal-50 sm:text-3xl">Registration received</h2>
                    <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[var(--muted)]">
                      {success.successMessage || form.settings.successMessage}
                    </p>
                    <div className="mx-auto mt-5 w-full max-w-xs rounded-xl border border-dashed border-teal-400/50 bg-white px-4 py-3 dark:bg-white/5">
                      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--muted)]">Reference number</p>
                      <p className="mt-0.5 font-serif text-2xl tracking-wide text-teal-800 dark:text-teal-200">{success.refNo}</p>
                    </div>
                    <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                      {success.allowReceipt && success.receiptToken ? (
                        <a
                          href={`/api/public/receipt/${success.id}?token=${encodeURIComponent(success.receiptToken)}`}
                          className="inline-flex h-10 items-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800 active:scale-[0.98]"
                        >
                          <Download className="size-4" /> Download PDF receipt
                        </a>
                      ) : null}
                      <a
                        href={whatsappHref}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-white px-4 text-sm font-semibold text-[var(--foreground)] transition hover:border-teal-500 active:scale-[0.98] dark:bg-white/5"
                      >
                        <MessageCircle className="size-4" /> Share on WhatsApp
                      </a>
                      {success.allowAnother && form.settings.allowAnother ? (
                        <button
                          type="button"
                          onClick={reset}
                          className="inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--border-strong)] px-4 text-sm font-semibold transition hover:border-teal-500 active:scale-[0.98]"
                        >
                          <RotateCcw className="size-4" /> Fill another
                        </button>
                      ) : null}
                    </div>
                    <p className="mt-4 text-[11px] text-[var(--muted)]">
                      Keep this reference number. It identifies your response for {eventName}.
                    </p>
                  </motion.div>
                ) : (
                  <motion.form
                    key="form"
                    onSubmit={submit}
                    noValidate
                    initial={reduce ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="mt-2"
                  >
                    {form.settings.showProgress ? (
                      <div className="mb-3 mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 px-3 py-2.5">
                        <div className="flex items-center justify-between text-[11px] font-semibold">
                          <span className="uppercase tracking-[0.14em] text-[var(--muted)]">Completion</span>
                          <span className="tabular-nums text-teal-800 dark:text-teal-300">{percent}%</span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white dark:bg-white/10">
                          <motion.div
                            className="h-full rounded-full bg-gradient-to-r from-teal-600 to-gold-400"
                            initial={false}
                            animate={{ width: `${percent}%` }}
                            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                          />
                        </div>
                      </div>
                    ) : null}

                    <div className="divide-y divide-[var(--border)]/70">
                      {groups.map((group) => (
                        <FormRow
                          key={group.key}
                          group={group}
                          answers={answers}
                          errors={errors}
                          setAnswer={setAnswer}
                          disabled={submitting}
                          formId={form.id}
                        />
                      ))}
                    </div>

                    <div className="relative mt-6 space-y-4">
                      <div className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden" aria-hidden>
                        <label htmlFor="website-hp">Leave this empty</label>
                        <input
                          id="website-hp"
                          name="website"
                          tabIndex={-1}
                          autoComplete="off"
                          value={honeypot}
                          onChange={(event) => setHoneypot(event.target.value)}
                        />
                      </div>

                      {form.settings.requireConsent ? (
                        <div
                          id="consent-box"
                          tabIndex={-1}
                          className={cn(
                            "rounded-xl border p-3.5",
                            errors.__consent ? "border-[var(--danger)] bg-rose-50/50" : "border-[var(--border)] bg-[var(--surface-muted)]/50",
                          )}
                        >
                          <label className="flex cursor-pointer items-start gap-3 text-[13px] leading-relaxed">
                            <span className="relative mt-0.5 flex size-5 shrink-0 items-center justify-center">
                              <input
                                type="checkbox"
                                checked={consent}
                                onChange={(event) => {
                                  setConsent(event.target.checked);
                                  setErrors((current) => {
                                    const next = { ...current };
                                    delete next.__consent;
                                    return next;
                                  });
                                }}
                                className="peer sr-only"
                                aria-describedby="consent-text"
                                aria-invalid={Boolean(errors.__consent)}
                              />
                              <span className="absolute inset-0 rounded-md border-2 border-[var(--border-strong)] bg-white transition peer-checked:border-teal-700 peer-checked:bg-teal-700 peer-focus-visible:ring-2 peer-focus-visible:ring-teal-600 peer-focus-visible:ring-offset-2 dark:bg-white/5" />
                              <Check className="relative size-3.5 text-white opacity-0 transition peer-checked:opacity-100" strokeWidth={3} />
                            </span>
                            <span id="consent-text" className="text-[var(--muted)]">
                              {form.settings.consentText ||
                                "I confirm the information provided is accurate and may be used for this registration."}
                            </span>
                          </label>
                          {errors.__consent ? (
                            <p role="alert" className="mt-1.5 pl-8 text-xs font-medium text-[var(--danger)]">
                              {errors.__consent}
                            </p>
                          ) : null}
                        </div>
                      ) : null}

                      <div className="flex flex-col items-center gap-2">
                        <motion.button
                          type="submit"
                          disabled={submitting}
                          whileTap={reduce ? undefined : { scale: 0.99 }}
                          className="group relative inline-flex h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-teal-700 px-6 text-[15px] font-bold text-white shadow-[0_16px_36px_-18px_rgba(15,92,90,0.9)] transition-colors hover:bg-teal-800 disabled:cursor-wait disabled:opacity-80 dark:bg-teal-500 dark:text-teal-950 dark:hover:bg-teal-400"
                        >
                          <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/15 to-transparent transition-transform duration-700 group-hover:translate-x-full" aria-hidden />
                          {submitting ? (
                            <>
                              <Loader2 className="size-4 animate-spin" /> Submitting…
                            </>
                          ) : (
                            <>
                              Submit registration
                              <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                            </>
                          )}
                        </motion.button>
                        <p className="flex items-center gap-1.5 text-[11px] text-[var(--muted)]">
                          <ShieldCheck className="size-3.5" aria-hidden />
                          Your details are used only for this registration. No spam, ever.
                        </p>
                      </div>
                    </div>
                  </motion.form>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-col items-center justify-between gap-1 px-2 text-[10px] text-[var(--muted)] sm:flex-row">
          <p>
            © {new Date().getFullYear()} {eventName}
          </p>
          <p className="flex items-center gap-1">
            Powered by <span className="font-semibold text-teal-800 dark:text-teal-300">Voice Forms</span>
          </p>
        </div>
      </div>
    </div>
  );
}

function FormRow({
  group,
  answers,
  errors,
  setAnswer,
  disabled,
  formId,
}: {
  group: Group;
  answers: Record<string, unknown>;
  errors: Record<string, string>;
  setAnswer: (fieldId: string, value: unknown) => void;
  disabled: boolean;
  formId: string;
}) {
  const first = group.fields[0];
  if (!isInputField(first.type)) {
    return (
      <div data-field-id={first.id} className="py-3">
        <FieldRenderer field={first} value={undefined} onChange={() => undefined} />
      </div>
    );
  }

  return (
    <div data-field-id={first.id} className="flex items-start gap-2.5 py-4 sm:gap-3.5">
      <span
        className="mt-1 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-teal-700 text-[11px] font-bold text-white shadow-sm sm:size-7 sm:text-xs"
        aria-hidden
      >
        {group.index}
      </span>
      <div
        className={cn(
          "grid min-w-0 flex-1 gap-4",
          group.fields.length === 2 ? "sm:grid-cols-2" : "grid-cols-1",
          first.type === "repeater" && "grid-cols-1",
        )}
      >
        {group.fields.map((field) => (
          <FieldRenderer
            key={field.id}
            field={field}
            value={answers[field.id]}
            onChange={(value) => setAnswer(field.id, value)}
            error={errors[field.id]}
            errors={errors}
            pathPrefix=""
            disabled={disabled}
          />
        ))}
      </div>
      <span className="sr-only">Form {formId}</span>
    </div>
  );
}
