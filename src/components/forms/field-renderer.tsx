"use client";

import { useId, type ReactNode } from "react";
import { motion } from "motion/react";
import { Check, Plus, Star, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { FormField } from "@/lib/form-schema";
import { ImageUpload } from "./image-upload";
import { SignaturePad } from "./signature-pad";

export interface FieldRendererProps {
  field: FormField;
  value: unknown;
  onChange: (value: unknown) => void;
  error?: string;
  errors?: Record<string, string>;
  pathPrefix?: string;
  index?: number;
  disabled?: boolean;
  preview?: boolean;
}

function UnderlineControl({ children, invalid }: { children: ReactNode; invalid?: boolean }) {
  return (
    <div
      className={cn(
        "group/input relative rounded-lg bg-[var(--surface-muted)]/70 px-3 pb-0.5 pt-0",
        invalid && "bg-rose-50/60",
      )}
    >
      {children}
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-x-2 bottom-0 h-[2px] origin-left scale-x-0 rounded-full bg-teal-600 transition-transform duration-300 group-focus-within/input:scale-x-100",
          invalid && "bg-[var(--danger)]",
        )}
      />
    </div>
  );
}

function baseInputClass(invalid?: boolean) {
  return cn(
    "h-11 w-full border-0 bg-transparent text-[15px] text-[var(--foreground)] outline-none placeholder:text-[var(--muted)]/55",
    invalid && "text-[var(--danger)]",
  );
}

function ErrorText({ id, error }: { id: string; error?: string }) {
  if (!error) return null;
  return (
    <p id={id} role="alert" className="mt-1.5 flex items-center gap-1 text-xs font-medium text-[var(--danger)]">
      <span className="inline-block size-1.5 rounded-full bg-[var(--danger)]" aria-hidden />
      {error}
    </p>
  );
}

export function FieldRenderer({
  field,
  value,
  onChange,
  error,
  errors,
  pathPrefix = "",
  disabled,
  preview,
}: FieldRendererProps) {
  const autoId = useId();
  const inputId = `${field.id}-${autoId}`;
  const describedBy = error ? `${inputId}-error` : undefined;

  if (field.type === "section") {
    return (
      <div className="pt-4">
        <h2 className="font-serif text-xl text-teal-900 dark:text-teal-100">{field.label}</h2>
        {field.helper ? <p className="mt-1 text-sm text-[var(--muted)]">{field.helper}</p> : null}
      </div>
    );
  }
  if (field.type === "divider") {
    return (
      <div className="flex items-center gap-3 py-2" aria-hidden>
        <span className="h-px flex-1 bg-[var(--border)]" />
        <span className="size-1.5 rotate-45 bg-gold-400" />
        <span className="h-px flex-1 bg-[var(--border)]" />
      </div>
    );
  }
  if (field.type === "info") {
    return (
      <div className="rounded-xl border border-gold-200 bg-gold-50/70 px-4 py-3 text-sm leading-relaxed text-gold-900 dark:border-gold-400/20 dark:bg-gold-400/5 dark:text-gold-100">
        <p className="font-semibold">{field.label}</p>
        {field.helper ? <p className="mt-0.5 opacity-90">{field.helper}</p> : null}
      </div>
    );
  }

  if (field.type === "repeater") {
    return (
      <RepeaterField
        field={field}
        value={value}
        onChange={onChange}
        errors={errors}
        pathPrefix={pathPrefix}
        disabled={disabled}
        preview={preview}
      />
    );
  }

  if (field.type === "image" || field.type === "file") {
    return (
      <div>
        <FieldLabel field={field} htmlFor={inputId} />
        <div className="mt-2">
          <ImageUpload
            value={typeof value === "string" ? value : ""}
            onChange={(next) => onChange(next)}
            label={field.label}
            error={error}
            kind={field.accept === "stamp" ? "stamp" : "photo"}
            disabled={disabled}
          />
        </div>
        {field.helper ? <p className="mt-1 text-xs text-[var(--muted)]">{field.helper}</p> : null}
      </div>
    );
  }

  if (field.type === "signature") {
    return (
      <div>
        <FieldLabel field={field} htmlFor={inputId} />
        <div className="mt-2">
          <SignaturePad
            value={typeof value === "string" ? value : ""}
            onChange={(next) => onChange(next)}
            label={field.label}
            error={error}
          />
        </div>
      </div>
    );
  }

  const labelNode = (
    <label htmlFor={inputId} className="block">
      <span className="text-[13px] font-semibold leading-snug text-teal-950 dark:text-teal-50">
        {field.label}
        {field.required ? (
          <span className="ml-1 text-[var(--crimson)]" aria-hidden>
            *
          </span>
        ) : null}
      </span>
      {field.helper && !["image", "signature"].includes(field.type) ? (
        <span className="mt-0.5 block text-[11px] font-normal leading-snug text-[var(--muted)]">{field.helper}</span>
      ) : null}
    </label>
  );

  let control: ReactNode = null;

  switch (field.type) {
    case "short_text":
    case "email":
    case "phone":
    case "number":
    case "date":
    case "time": {
      const type =
        field.type === "email"
          ? "email"
          : field.type === "phone"
            ? "tel"
            : field.type === "number"
              ? "number"
              : field.type === "date"
                ? "date"
                : field.type === "time"
                  ? "time"
                  : "text";
      control = (
        <UnderlineControl invalid={Boolean(error)}>
          <input
            id={inputId}
            type={type}
            inputMode={field.type === "phone" ? "tel" : field.type === "number" ? "numeric" : undefined}
            autoComplete={field.type === "phone" ? "tel" : field.type === "email" ? "email" : "off"}
            placeholder={field.placeholder || (field.type === "phone" ? "0300 1234567" : undefined)}
            value={value === undefined || value === null ? "" : String(value)}
            onChange={(event) => onChange(event.target.value)}
            disabled={disabled}
            required={field.required && !preview}
            aria-invalid={Boolean(error)}
            aria-describedby={describedBy}
            aria-required={field.required}
            className={baseInputClass(Boolean(error))}
            min={field.type === "number" ? field.min : undefined}
            max={field.type === "number" ? field.max : undefined}
          />
        </UnderlineControl>
      );
      break;
    }
    case "long_text":
      control = (
        <UnderlineControl invalid={Boolean(error)}>
          <textarea
            id={inputId}
            rows={field.rows ?? 3}
            placeholder={field.placeholder}
            value={value === undefined || value === null ? "" : String(value)}
            onChange={(event) => onChange(event.target.value)}
            disabled={disabled}
            required={field.required && !preview}
            aria-invalid={Boolean(error)}
            aria-describedby={describedBy}
            aria-required={field.required}
            className="w-full resize-y border-0 bg-transparent py-2.5 text-[15px] leading-relaxed text-[var(--foreground)] outline-none placeholder:text-[var(--muted)]/55"
          />
        </UnderlineControl>
      );
      break;
    case "select":
      control = (
        <UnderlineControl invalid={Boolean(error)}>
          <select
            id={inputId}
            value={value === undefined || value === null ? "" : String(value)}
            onChange={(event) => onChange(event.target.value)}
            disabled={disabled}
            required={field.required && !preview}
            aria-invalid={Boolean(error)}
            aria-describedby={describedBy}
            className={cn(baseInputClass(Boolean(error)), "cursor-pointer appearance-none")}
          >
            <option value="">Select an option…</option>
            {(field.options ?? []).map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </UnderlineControl>
      );
      break;
    case "designation":
    case "radio": {
      control = (
        <div
          role="radiogroup"
          aria-label={field.label}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={cn("flex flex-wrap gap-2", field.type === "designation" && "gap-2.5")}
        >
          {(field.options ?? []).map((option) => {
            const selected = String(value ?? "") === option.value;
            return (
              <label
                key={option.value}
                className={cn(
                  "group relative inline-flex cursor-pointer select-none items-center gap-2 rounded-full border px-4 py-2 text-[13px] font-semibold transition-[transform,background-color,border-color,box-shadow] duration-150 active:translate-y-px",
                  selected
                    ? "border-teal-700 bg-teal-700 text-white shadow-[0_6px_0_-2px_rgba(8,47,46,0.45),0_10px_20px_-12px_rgba(15,92,90,0.6)] dark:border-teal-400 dark:bg-teal-400 dark:text-teal-950"
                    : "border-[var(--border-strong)] bg-[var(--surface)] text-[var(--foreground)] hover:border-teal-500 hover:bg-teal-50/60 dark:hover:bg-teal-400/10",
                )}
              >
                <input
                  type="radio"
                  name={field.id}
                  value={option.value}
                  checked={selected}
                  onChange={() => onChange(option.value)}
                  disabled={disabled}
                  className="sr-only"
                />
                <span
                  className={cn(
                    "flex size-3.5 items-center justify-center rounded-full border transition",
                    selected ? "border-white/80 bg-white/20" : "border-[var(--border-strong)]",
                  )}
                  aria-hidden
                >
                  {selected ? <Check className="size-2.5" strokeWidth={3} /> : null}
                </span>
                {option.label}
              </label>
            );
          })}
        </div>
      );
      break;
    }
    case "checkboxes": {
      const selected = Array.isArray(value) ? value.map(String) : [];
      control = (
        <div aria-describedby={describedBy} className="flex flex-col gap-2">
          {(field.options ?? []).map((option) => {
            const checked = selected.includes(option.value);
            return (
              <label
                key={option.value}
                className="group flex cursor-pointer items-center gap-2.5 text-sm text-[var(--foreground)]"
              >
                <input
                  type="checkbox"
                  value={option.value}
                  checked={checked}
                  onChange={() => {
                    onChange(
                      checked ? selected.filter((entry) => entry !== option.value) : [...selected, option.value],
                    );
                  }}
                  className="peer sr-only"
                />
                <span
                  className={cn(
                    "flex size-5 items-center justify-center rounded-md border-2 transition-all duration-150 peer-focus-visible:ring-2 peer-focus-visible:ring-teal-600 peer-focus-visible:ring-offset-2",
                    checked
                      ? "border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-400 dark:text-teal-950"
                      : "border-[var(--border-strong)] bg-[var(--surface)] group-hover:border-teal-500",
                  )}
                  aria-hidden
                >
                  {checked ? (
                    <motion.svg
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.22 }}
                      viewBox="0 0 24 24"
                      className="size-3.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <motion.path d="M20 6 9 17l-5-5" />
                    </motion.svg>
                  ) : null}
                </span>
                {option.label}
              </label>
            );
          })}
        </div>
      );
      break;
    }
    case "yesno": {
      control = (
        <div className="flex gap-2" role="radiogroup" aria-label={field.label}>
          {[
            { label: "Yes", bool: true },
            { label: "No", bool: false },
          ].map((option) => {
            const selected = value === option.bool;
            return (
              <label
                key={option.label}
                className={cn(
                  "flex-1 cursor-pointer rounded-lg border py-2 text-center text-sm font-semibold transition active:scale-[0.98]",
                  selected
                    ? "border-teal-700 bg-teal-700 text-white"
                    : "border-[var(--border-strong)] bg-[var(--surface)] hover:border-teal-500",
                )}
              >
                <input
                  type="radio"
                  name={field.id}
                  checked={selected}
                  onChange={() => onChange(option.bool)}
                  className="sr-only"
                />
                {option.label}
              </label>
            );
          })}
        </div>
      );
      break;
    }
    case "rating": {
      const max = field.max ?? 5;
      const current = Number(value ?? 0);
      control = (
        <div className="flex items-center gap-1.5" role="radiogroup" aria-label={field.label}>
          {Array.from({ length: max }).map((_, starIndex) => {
            const starValue = starIndex + 1;
            const active = current >= starValue;
            return (
              <button
                key={starValue}
                type="button"
                role="radio"
                aria-checked={current === starValue}
                aria-label={`${starValue} out of ${max}`}
                onClick={() => onChange(current === starValue ? 0 : starValue)}
                className="rounded-md p-0.5 transition hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                <Star
                  className={cn(
                    "size-7 transition-colors",
                    active ? "fill-gold-400 text-gold-500" : "fill-transparent text-[var(--border-strong)]",
                  )}
                />
              </button>
            );
          })}
          <span className="ml-1 text-xs text-[var(--muted)]">{current > 0 ? `${current} / ${max}` : "Not rated"}</span>
        </div>
      );
      break;
    }
    default:
      control = null;
  }

  return (
    <div className="w-full">
      <div className="mb-1.5">{labelNode}</div>
      {control}
      <ErrorText id={`${inputId}-error`} error={error} />
    </div>
  );
}

function FieldLabel({ field, htmlFor }: { field: FormField; htmlFor: string }) {
  return (
    <label htmlFor={htmlFor} className="flex items-baseline justify-between gap-2">
      <span className="text-[13px] font-semibold text-teal-950 dark:text-teal-50">
        {field.label}
        {field.required ? (
          <span className="ml-1 text-[var(--crimson)]" aria-hidden>
            *
          </span>
        ) : null}
      </span>
      <span className="text-[10px] uppercase tracking-wide text-[var(--muted)]">Image</span>
    </label>
  );
}

function RepeaterField({
  field,
  value,
  onChange,
  errors,
  pathPrefix,
  disabled,
  preview,
}: {
  field: FormField;
  value: unknown;
  onChange: (value: unknown) => void;
  errors?: Record<string, string>;
  pathPrefix: string;
  disabled?: boolean;
  preview?: boolean;
}) {
  const rows = Array.isArray(value) ? (value as Record<string, unknown>[]) : [];
  const max = field.repeatMax ?? 5;
  const min = field.repeatMin ?? 0;
  const label = field.repeatLabel || "Entry";

  const setRow = (index: number, subId: string, next: unknown) => {
    const copy = rows.map((row, rowIndex) => (rowIndex === index ? { ...row, [subId]: next } : row));
    onChange(copy);
  };

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)]/60 p-3 sm:p-4">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-teal-950 dark:text-teal-50">
            {field.label}
            {field.required ? <span className="ml-1 text-[var(--crimson)]">*</span> : null}
          </p>
          {field.helper ? <p className="mt-0.5 text-xs text-[var(--muted)]">{field.helper}</p> : null}
        </div>
        <span className="rounded-full bg-[var(--surface-muted)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--muted)]">
          {rows.length} / {max}
        </span>
      </div>

      <div className="space-y-4">
        {rows.map((row, index) => (
          <div key={index} className="relative rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-teal-700 dark:text-teal-300">
                {label} {index + 1}
              </span>
              <button
                type="button"
                onClick={() => onChange(rows.filter((_, rowIndex) => rowIndex !== index))}
                disabled={disabled || rows.length <= min}
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold text-[var(--danger)] transition hover:bg-rose-50 disabled:opacity-40 dark:hover:bg-rose-500/10"
              >
                <Trash2 className="size-3" /> Remove
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {(field.fields ?? []).map((sub) => {
                const key = `${pathPrefix}${field.id}[${index}].${sub.id}`;
                return (
                  <div key={sub.id} className={sub.width === "full" ? "sm:col-span-2" : ""}>
                    <FieldRenderer
                      field={sub}
                      value={row?.[sub.id]}
                      onChange={(next) => setRow(index, sub.id, next)}
                      error={errors?.[key]}
                      errors={errors}
                      pathPrefix={`${pathPrefix}${field.id}[${index}].`}
                      disabled={disabled}
                      preview={preview}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onChange([...rows, {}])}
          disabled={disabled || rows.length >= max}
          className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-teal-600/60 px-3 py-1.5 text-xs font-semibold text-teal-800 transition hover:bg-teal-50 disabled:opacity-40 dark:text-teal-300 dark:hover:bg-teal-400/10"
        >
          <Plus className="size-3.5" /> Add {label.toLowerCase()}
        </button>
        {errors?.[`${pathPrefix}${field.id}`] ? (
          <p className="text-xs font-medium text-[var(--danger)]" role="alert">
            {errors[`${pathPrefix}${field.id}`]}
          </p>
        ) : null}
      </div>
    </div>
  );
}
