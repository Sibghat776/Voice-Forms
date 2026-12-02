import { z } from "zod";

/* ------------------------------------------------------------------ types */
export const FIELD_TYPES = [
  "short_text",
  "long_text",
  "phone",
  "email",
  "number",
  "date",
  "time",
  "select",
  "radio",
  "checkboxes",
  "designation",
  "yesno",
  "rating",
  "image",
  "signature",
  "file",
  "section",
  "divider",
  "info",
  "repeater",
] as const;

export type FieldType = (typeof FIELD_TYPES)[number];
export type FieldWidth = "full" | "half" | "third";

export interface FieldOption {
  label: string;
  value: string;
}

export interface FieldCondition {
  fieldId: string;
  operator: "equals" | "not_equals" | "filled";
  value?: string;
}

export interface FormField {
  id: string;
  type: FieldType;
  label: string;
  helper?: string;
  placeholder?: string;
  required: boolean;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  defaultValue?: string;
  width: FieldWidth;
  options?: FieldOption[];
  min?: number;
  max?: number;
  rows?: number;
  accept?: "stamp" | "photo" | "signature";
  showIf?: FieldCondition | null;
  /** repeater only */
  fields?: FormField[];
  repeatMin?: number;
  repeatMax?: number;
  repeatLabel?: string;
}

export interface OrganizerLine {
  label: string;
  value: string;
}

export interface FormTheme {
  preset: "classic" | "royal" | "emerald" | "midnight";
  bannerText: string;
  title: string;
  subtitle: string;
  description: string;
  sectionPill: string;
  organizerLines: OrganizerLine[];
  logos: { vpsa: string; partner: string };
  partnerWordmark: string;
  footerNote: string;
}

export interface FormSettings {
  refPrefix: string;
  openAt: string | null;
  closeAt: string | null;
  maxSubmissions: number | null;
  uniqueFields: string[];
  successMessage: string;
  allowAnother: boolean;
  allowReceipt: boolean;
  consentText: string;
  showProgress: boolean;
  requireConsent: boolean;
}

export type AnswerMap = Record<string, unknown>;

export const PHONE_REGEX = /^(?:\+92|92|0)3[0-9]{9}$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const HEX_COLOR_REGEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

const DESIGNATIONS = ["Principal", "Administrator", "Coordinator"];

/* ---------------------------------------------------------------- defaults */
export function newFieldId(): string {
  return `f_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;
}

export function newField(type: FieldType, orderHint = 0): FormField {
  const base: FormField = {
    id: newFieldId(),
    type,
    label: defaultLabel(type, orderHint),
    required: false,
    width: "full",
    helper: "",
    placeholder: "",
    showIf: null,
  };
  switch (type) {
    case "phone":
      return { ...base, placeholder: "0300 1234567", helper: "Pakistani mobile number (03XX XXXXXXX)." };
    case "email":
      return { ...base, placeholder: "name@school.edu.pk" };
    case "long_text":
      return { ...base, rows: 3 };
    case "select":
    case "radio":
    case "checkboxes":
    case "designation":
      return {
        ...base,
        options:
          type === "designation"
            ? DESIGNATIONS.map((d) => ({ label: d, value: d }))
            : [
                { label: "Option one", value: "Option one" },
                { label: "Option two", value: "Option two" },
              ],
      };
    case "rating":
      return { ...base, max: 5 };
    case "number":
      return { ...base, min: undefined, max: undefined };
    case "image":
    case "file":
      return { ...base, accept: "photo", helper: "JPG, PNG or WebP. Max 300 KB after compression." };
    case "signature":
      return { ...base, accept: "signature", helper: "Draw your signature, or upload an image of it." };
    case "section":
    case "divider":
      return { ...base, label: type === "section" ? `Section ${orderHint + 1}` : "" };
    case "info":
      return { ...base, label: "Information", helper: "Add a short note for respondents." };
    case "repeater":
      return {
        ...base,
        label: "Repeater group",
        repeatMin: 0,
        repeatMax: 5,
        repeatLabel: "Entry",
        fields: [newField("short_text", 0)],
      };
    default:
      return base;
  }
}

function defaultLabel(type: FieldType, orderHint: number): string {
  const labels: Partial<Record<FieldType, string>> = {
    short_text: `Question ${orderHint + 1}`,
    long_text: `Question ${orderHint + 1}`,
    phone: "Contact Number",
    email: "Email Address",
    number: `Number ${orderHint + 1}`,
    date: `Date ${orderHint + 1}`,
    time: `Time ${orderHint + 1}`,
    select: `Dropdown ${orderHint + 1}`,
    radio: `Choice ${orderHint + 1}`,
    checkboxes: `Checkboxes ${orderHint + 1}`,
    designation: "Designation",
    yesno: `Yes / No ${orderHint + 1}`,
    rating: `Rating ${orderHint + 1}`,
    image: "Upload image",
    signature: "Signature",
    file: "Upload photo",
  };
  return labels[type] ?? "New field";
}

export function defaultTheme(): FormTheme {
  return {
    preset: "classic",
    bannerText: "Voice of Private Schools Association",
    title: "Principals' Convention 2026",
    subtitle: "Honouring Excellence in School Education",
    description:
      "In recognition of outstanding contributions of private schools' principals, administrators and coordinators towards promoting education.",
    sectionPill: "Registration Form",
    organizerLines: [
      { label: "Organized by", value: "Voice of Private Schools Association" },
      { label: "In collaboration with", value: "Spectrum Publishers" },
    ],
    logos: { vpsa: "", partner: "" },
    partnerWordmark: "Spectrum Publishers",
    footerNote: "Voice of Private Schools Association — Education First.",
  };
}

export function defaultSettings(): FormSettings {
  return {
    refPrefix: "VF",
    openAt: null,
    closeAt: null,
    maxSubmissions: null,
    uniqueFields: [],
    successMessage:
      "Your response has been recorded. Our team will review it and contact you with the next steps.",
    allowAnother: true,
    allowReceipt: true,
    consentText: "I confirm that the information provided is accurate and may be used for registration purposes.",
    showProgress: true,
    requireConsent: true,
  };
}

/* ------------------------------------------------------------------- zod */
export const fieldOptionSchema = z.object({
  label: z.string().min(1).max(160),
  value: z.string().min(1).max(160),
});

export const conditionSchema = z.object({
  fieldId: z.string().min(1).max(80),
  operator: z.enum(["equals", "not_equals", "filled"]),
  value: z.string().max(300).optional(),
});

export const formFieldSchema: z.ZodType<FormField> = z.lazy(() =>
  z.object({
    id: z.string().min(1).max(80),
    type: z.enum(FIELD_TYPES),
    label: z.string().max(300).default(""),
    helper: z.string().max(600).optional(),
    placeholder: z.string().max(300).optional(),
    required: z.boolean().default(false),
    minLength: z.number().int().min(0).max(10000).optional(),
    maxLength: z.number().int().min(0).max(10000).optional(),
    pattern: z.string().max(300).optional(),
    defaultValue: z.string().max(2000).optional(),
    width: z.enum(["full", "half", "third"]).default("full"),
    options: z.array(fieldOptionSchema).max(100).optional(),
    min: z.number().optional(),
    max: z.number().optional(),
    rows: z.number().int().min(1).max(12).optional(),
    accept: z.enum(["stamp", "photo", "signature"]).optional(),
    showIf: conditionSchema.nullable().optional(),
    fields: z.array(formFieldSchema).max(80).optional(),
    repeatMin: z.number().int().min(0).max(50).optional(),
    repeatMax: z.number().int().min(1).max(50).optional(),
    repeatLabel: z.string().max(80).optional(),
  }),
);

export const themeSchema = z.object({
  preset: z.enum(["classic", "royal", "emerald", "midnight"]).default("classic"),
  bannerText: z.string().max(200).default(""),
  title: z.string().max(300).default(""),
  subtitle: z.string().max(300).default(""),
  description: z.string().max(2000).default(""),
  sectionPill: z.string().max(120).default(""),
  organizerLines: z
    .array(z.object({ label: z.string().max(120), value: z.string().max(200) }))
    .max(6)
    .default([]),
  logos: z
    .object({ vpsa: z.string().max(3_000_000).default(""), partner: z.string().max(3_000_000).default("") })
    .default({ vpsa: "", partner: "" }),
  partnerWordmark: z.string().max(200).default(""),
  footerNote: z.string().max(400).default(""),
});

export const settingsSchema = z.object({
  refPrefix: z
    .string()
    .min(1)
    .max(12)
    .regex(/^[A-Z0-9]+$/i, "Use letters and digits only"),
  openAt: z.string().max(40).nullable().default(null),
  closeAt: z.string().max(40).nullable().default(null),
  maxSubmissions: z.number().int().min(1).max(1_000_000).nullable().default(null),
  uniqueFields: z.array(z.string().max(80)).max(10).default([]),
  successMessage: z.string().max(1000).default(""),
  allowAnother: z.boolean().default(true),
  allowReceipt: z.boolean().default(true),
  consentText: z.string().max(1200).default(""),
  showProgress: z.boolean().default(true),
  requireConsent: z.boolean().default(false),
});

export const objectIdSchema = z.string().regex(/^[a-f0-9]{24}$/i, "Invalid identifier");

export const formInputSchema = z.object({
  eventId: objectIdSchema,
  title: z.string().min(2).max(200),
  slug: z
    .string()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and single hyphens"),
  status: z.enum(["draft", "published", "closed"]).default("draft"),
  fields: z.array(formFieldSchema).max(200),
  theme: themeSchema,
  settings: settingsSchema,
});

export const eventInputSchema = z.object({
  name: z.string().min(2).max(160),
  slug: z
    .string()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and single hyphens"),
  description: z.string().max(2000).default(""),
  startDate: z.string().max(40).nullable().optional(),
  endDate: z.string().max(40).nullable().optional(),
  status: z.enum(["active", "archived"]).default("active"),
});

/* ---------------------------------------------------------------- helpers */
export const INPUT_TYPES: FieldType[] = [
  "short_text",
  "long_text",
  "phone",
  "email",
  "number",
  "date",
  "time",
  "select",
  "radio",
  "checkboxes",
  "designation",
  "yesno",
  "rating",
  "image",
  "signature",
  "file",
  "repeater",
];

export function isInputField(type: FieldType): boolean {
  return INPUT_TYPES.includes(type);
}

export function isFileField(type: FieldType): boolean {
  return type === "image" || type === "signature" || type === "file";
}

export function visibleFields(fields: FormField[], answers: AnswerMap): FormField[] {
  return fields.filter((f) => isFieldVisible(f, answers));
}

export function isFieldVisible(field: FormField, answers: AnswerMap): boolean {
  const cond = field.showIf;
  if (!cond || !cond.fieldId) return true;
  const raw = answers[cond.fieldId];
  const flat = Array.isArray(raw) ? raw.join(",") : raw === undefined || raw === null ? "" : String(raw);
  if (cond.operator === "filled") return flat.trim().length > 0;
  if (cond.operator === "equals") return flat === (cond.value ?? "");
  if (cond.operator === "not_equals") return flat !== (cond.value ?? "");
  return true;
}

export function normalizePhone(input: string): string {
  const digits = input.replace(/[^\d+]/g, "");
  if (digits.startsWith("+92")) return `92${digits.slice(3)}`;
  if (digits.startsWith("92")) return digits;
  if (digits.startsWith("0")) return `92${digits.slice(1)}`;
  return digits;
}

export function formatPhoneDisplay(value: string): string {
  const n = normalizePhone(value);
  if (/^923\d{9}$/.test(n)) return `+92 ${n.slice(2, 5)} ${n.slice(5)}`;
  return value;
}

/** Magic-byte check: the claim in a MIME prefix is never trusted alone. */
export function detectImageMime(dataUri: string): "image/jpeg" | "image/png" | "image/webp" | null {
  const comma = dataUri.indexOf(",");
  if (comma < 0 || !dataUri.startsWith("data:")) return null;
  const header = dataUri.slice(0, comma);
  if (!/^data:image\/(jpeg|jpg|png|webp);base64$/i.test(header)) return null;
  let head: string;
  try {
    head = Buffer.from(dataUri.slice(comma + 1, comma + 60), "base64").toString("hex");
  } catch {
    return null;
  }
  if (head.startsWith("ffd8ff")) return "image/jpeg";
  if (head.startsWith("89504e47")) return "image/png";
  if (head.startsWith("52494646") && head.slice(16, 24) === "57454250") return "image/webp";
  return null;
}

export function isValidImageDataUri(value: string, maxBytes = 900 * 1024): boolean {
  if (!value.startsWith("data:image/")) return false;
  const mime = detectImageMime(value);
  if (!mime) return false;
  const base64 = value.slice(value.indexOf(",") + 1);
  return (base64.length * 3) / 4 <= maxBytes;
}

/* ------------------------------------------------------------- validation */
export interface ValidationResult {
  ok: boolean;
  errors: Record<string, string>;
  cleaned: AnswerMap;
  files: Record<string, string>;
}

type ValidateOptions = {
  enforceServerFileChecks?: boolean;
  requireConsent?: boolean;
  consent?: boolean;
  consentText?: string;
};

function emptyCheck(field: FormField, value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === "string") return value.trim().length === 0;
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

function validateOne(
  field: FormField,
  value: unknown,
  answers: AnswerMap,
  errors: Record<string, string>,
  cleaned: AnswerMap,
  files: Record<string, string>,
  keyPrefix: string,
  opts: ValidateOptions,
): void {
  const key = keyPrefix ? `${keyPrefix}.${field.id}` : field.id;
  const isVisible = isFieldVisible(field, answers);

  if (!isVisible) return;

  if (field.type === "section" || field.type === "divider" || field.type === "info") {
    return;
  }

  if (field.type === "repeater") {
    const rows = Array.isArray(value) ? value : [];
    const min = field.repeatMin ?? 0;
    const max = field.repeatMax ?? 5;
    if (rows.length > max) {
      errors[key] = `You can add at most ${max} ${field.repeatLabel ?? "entries"}.`;
      return;
    }
    if ((field.required || rows.some((r) => r && typeof r === "object" && Object.keys(r).length > 0)) && rows.length < Math.max(min, 1)) {
      errors[key] = `Please add at least ${Math.max(min, 1)} ${field.repeatLabel ?? "entry"}.`;
      return;
    }
    const cleanedRows: Record<string, unknown>[] = [];
    rows.forEach((row, index) => {
      const rowAnswers = (row ?? {}) as AnswerMap;
      const merged: AnswerMap = { ...answers, ...rowAnswers };
      const rowOut: Record<string, unknown> = {};
      for (const sub of field.fields ?? []) {
        validateOne(sub, rowAnswers[sub.id], merged, errors, rowOut, files, `${key}[${index}]`, opts);
      }
      cleanedRows.push(rowOut);
    });
    cleaned[field.id] = cleanedRows;
    return;
  }

  const required = field.required;
  if (emptyCheck(field, value)) {
    if (required) errors[key] = `${field.label || "This field"} is required.`;
    return;
  }

  switch (field.type) {
    case "short_text":
    case "long_text": {
      const text = String(value).trim();
      if (field.minLength && text.length < field.minLength) {
        errors[key] = `Please enter at least ${field.minLength} characters.`;
        return;
      }
      if (field.maxLength && text.length > field.maxLength) {
        errors[key] = `Please use at most ${field.maxLength} characters.`;
        return;
      }
      if (field.pattern) {
        try {
          if (!new RegExp(field.pattern).test(text)) {
            errors[key] = field.helper || "Please match the requested format.";
            return;
          }
        } catch {
          /* an invalid stored pattern must never block a respondent */
        }
      }
      cleaned[field.id] = text;
      return;
    }
    case "phone": {
      const text = String(value).trim();
      if (!PHONE_REGEX.test(text.replace(/\s|-/g, ""))) {
        errors[key] = "Enter a valid Pakistani mobile number, e.g. 0300 1234567.";
        return;
      }
      cleaned[field.id] = normalizePhone(text.replace(/\s|-/g, ""));
      return;
    }
    case "email": {
      const text = String(value).trim();
      if (!EMAIL_REGEX.test(text)) {
        errors[key] = "Enter a valid email address.";
        return;
      }
      cleaned[field.id] = text;
      return;
    }
    case "number": {
      const num = typeof value === "number" ? value : Number(String(value).trim());
      if (!Number.isFinite(num)) {
        errors[key] = "Enter a number.";
        return;
      }
      if (field.min !== undefined && num < field.min) {
        errors[key] = `Minimum value is ${field.min}.`;
        return;
      }
      if (field.max !== undefined && num > field.max) {
        errors[key] = `Maximum value is ${field.max}.`;
        return;
      }
      cleaned[field.id] = num;
      return;
    }
    case "date":
    case "time": {
      cleaned[field.id] = String(value);
      return;
    }
    case "select":
    case "radio":
    case "designation": {
      const text = String(value);
      const allowed = (field.options ?? []).map((o) => o.value);
      if (allowed.length && !allowed.includes(text)) {
        errors[key] = "Choose one of the listed options.";
        return;
      }
      cleaned[field.id] = text;
      return;
    }
    case "checkboxes": {
      const arr = Array.isArray(value) ? value.map(String) : [String(value)];
      const allowed = (field.options ?? []).map((o) => o.value);
      if (allowed.length && arr.some((v) => !allowed.includes(v))) {
        errors[key] = "Choose one of the listed options.";
        return;
      }
      cleaned[field.id] = arr;
      return;
    }
    case "yesno": {
      if (typeof value !== "boolean") {
        errors[key] = "Choose Yes or No.";
        return;
      }
      cleaned[field.id] = value;
      return;
    }
    case "rating": {
      const num = Number(value);
      const max = field.max ?? 5;
      if (!Number.isInteger(num) || num < 1 || num > max) {
        errors[key] = `Choose a rating between 1 and ${max}.`;
        return;
      }
      cleaned[field.id] = num;
      return;
    }
    case "image":
    case "signature":
    case "file": {
      const text = String(value);
      if (!text.startsWith("data:image/")) {
        errors[key] = "Please upload a JPG, PNG or WebP image.";
        return;
      }
      if (opts.enforceServerFileChecks) {
        if (!isValidImageDataUri(text)) {
          errors[key] = "That image is not valid, is too large, or is not a JPG, PNG or WebP file.";
          return;
        }
      } else {
        if (!/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(text)) {
          errors[key] = "Please upload a JPG, PNG or WebP image.";
          return;
        }
        if (text.length > 3_000_000) {
          errors[key] = "That image is still too large after compression. Please choose a smaller file.";
          return;
        }
      }
      cleaned[field.id] = text;
      files[key] = text;
      return;
    }
    default:
      return;
  }
}

export function validateAnswers(fields: FormField[], answers: AnswerMap, opts: ValidateOptions = {}): ValidationResult {
  const errors: Record<string, string> = {};
  const cleaned: AnswerMap = {};
  const files: Record<string, string> = {};

  for (const field of fields) {
    validateOne(field, answers[field.id], answers, errors, cleaned, files, "", opts);
  }

  if (opts.requireConsent && opts.consent !== true) {
    errors.__consent = "Please accept the declaration to continue.";
  }

  return { ok: Object.keys(errors).length === 0, errors, cleaned, files };
}

/** Required, visible input fields and how many are complete. */
export function computeProgress(fields: FormField[], answers: AnswerMap): { total: number; done: number; percent: number } {
  let total = 0;
  let done = 0;
  for (const field of fields) {
    if (!isInputField(field.type) || !isFieldVisible(field, answers)) continue;
    total += 1;
    const value = answers[field.id];
    const filled =
      field.type === "repeater"
        ? Array.isArray(value) && value.length > 0
        : !emptyCheck(field, value);
    if (filled) done += 1;
  }
  return { total, done, percent: total === 0 ? 0 : Math.round((done / total) * 100) };
}

export function collectFiles(fields: FormField[], answers: AnswerMap): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (list: FormField[], source: AnswerMap, prefix: string) => {
    for (const field of list) {
      if (!isFieldVisible(field, source)) continue;
      const value = source[field.id];
      if (field.type === "repeater" && Array.isArray(value)) {
        value.forEach((row, i) => {
          if (row && typeof row === "object") {
            walk(field.fields ?? [], row as AnswerMap, `${prefix}${field.id}[${i}].`);
          }
        });
      } else if (isFileField(field.type) && typeof value === "string" && value.startsWith("data:image/")) {
        out[`${prefix}${field.id}`] = value;
      }
    }
  };
  walk(fields, answers, "");
  return out;
}

export function flattenFields(fields: FormField[], prefix = ""): { field: FormField; label: string }[] {
  const out: { field: FormField; label: string }[] = [];
  for (const f of fields) {
    if (!isInputField(f.type)) continue;
    out.push({ field: f, label: `${prefix}${f.label}` });
    if (f.type === "repeater") out.push(...flattenFields(f.fields ?? [], `${prefix}${f.label} — `));
  }
  return out;
}

export function addressFieldIds(fields: FormField[]): string[] {
  return fields.filter((f) => /address/i.test(f.label)).map((f) => f.id);
}

export function searchableAnswerKeys(fields: FormField[]): string[] {
  const direct = fields.filter((f) => ["short_text", "long_text", "phone", "email"].includes(f.type)).map((f) => f.id);
  return direct;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 100);
}
