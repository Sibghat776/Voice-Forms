import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { format, formatDistanceToNow } from "date-fns";
import type { FormField } from "./form-schema";
import { formatPhoneDisplay, normalizePhone } from "./form-schema";
import type { SubmissionStatus } from "./config";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: Date | string | null | undefined, pattern = "d MMM yyyy") {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  return format(d, pattern);
}

export function formatDateTime(date: Date | string | null | undefined) {
  return formatDate(date, "d MMM yyyy, h:mm a");
}

export function timeAgo(date: Date | string) {
  const d = typeof date === "string" ? new Date(date) : date;
  return formatDistanceToNow(d, { addSuffix: true });
}

export function isFutureDate(value: string | null | undefined): boolean {
  if (!value) return false;
  const time = new Date(value).getTime();
  return Number.isFinite(time) && time > Date.now();
}

export function isPastDate(value: string | null | undefined): boolean {
  if (!value) return false;
  const time = new Date(value).getTime();
  return Number.isFinite(time) && time < Date.now();
}

export function statusTone(status: SubmissionStatus | string): string {
  switch (status) {
    case "new":
      return "bg-sky-50 text-sky-800 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/30";
    case "reviewed":
      return "bg-amber-50 text-amber-900 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30";
    case "confirmed":
      return "bg-emerald-50 text-emerald-800 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30";
    case "rejected":
      return "bg-rose-50 text-rose-800 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30";
    default:
      return "bg-stone-100 text-stone-700 ring-stone-200 dark:bg-white/10 dark:text-stone-200 dark:ring-white/15";
  }
}

export function waLink(phone: string): string | null {
  const normalized = normalizePhone(phone);
  if (!/^923\d{9}$/.test(normalized)) return null;
  return `https://wa.me/${normalized}`;
}

export function telLink(phone: string): string | null {
  const normalized = normalizePhone(phone);
  if (!/^923\d{9}$/.test(normalized)) return null;
  return `tel:+${normalized}`;
}

export function stringifyAnswer(field: FormField, value: unknown): string {
  if (value === undefined || value === null || value === "") return "";
  if (field.type === "phone" && typeof value === "string") return formatPhoneDisplay(value);
  if (Array.isArray(value)) {
    if (field.type === "repeater") {
      return value
        .map((row, index) => {
          const parts = Object.entries(row as Record<string, unknown>)
            .map(([id, v]) => {
              const sub = field.fields?.find((f) => f.id === id);
              return v ? `${sub?.label ?? id}: ${Array.isArray(v) ? v.join(", ") : String(v)}` : "";
            })
            .filter(Boolean);
          return parts.length ? `${field.repeatLabel ?? "Entry"} ${index + 1} — ${parts.join("; ")}` : "";
        })
        .filter(Boolean)
        .join(" | ");
    }
    return value.join(", ");
  }
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (field.type === "image" || field.type === "signature" || field.type === "file") return "[uploaded image]";
  return String(value);
}
