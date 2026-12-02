import { buildCsv, escapeVcf, flattenAnswers } from "./utils";
import { formatPhoneDisplay, normalizePhone, type FormField } from "./form-schema";
import { SITE } from "./config";

export interface ExportSubmission {
  refNo: string;
  createdAt: Date | string;
  status: string;
  note?: string;
  answers: Record<string, unknown>;
  userAgentFamily?: string;
  updatedAt?: Date | string;
}

export function submissionsCsv(fields: FormField[], submissions: ExportSubmission[]): string {
  const flattened = flattenAnswers(fields, {});
  const headers = ["Reference No", "Submitted At", "Status", ...flattened.map((entry) => entry.label), "Internal Note"];
  const rows: string[][] = [headers];
  for (const submission of submissions) {
    const values = flattenAnswers(fields, submission.answers);
    rows.push([
      submission.refNo,
      new Date(submission.createdAt).toISOString(),
      submission.status,
      ...values.map((entry) => entry.value),
      submission.note ?? "",
    ]);
  }
  return buildCsv(rows);
}

export function analyticsCsv(summary: {
  formTitle: string;
  total: number;
  byStatus: { status: string; count: number }[];
  byDay: { date: string; count: number }[];
  byField: { label: string; value: string; count: number }[];
  peakHours: { hour: number; count: number }[];
  devices: { name: string; count: number }[];
}): string {
  const rows: string[][] = [
    ["Voice Forms analytics summary"],
    ["Form", summary.formTitle],
    ["Generated", new Date().toISOString()],
    ["Total responses", String(summary.total)],
    [],
    ["Status", "Count"],
    ...summary.byStatus.map((s) => [s.status, String(s.count)]),
    [],
    ["Date", "Responses"],
    ...summary.byDay.map((d) => [d.date, String(d.count)]),
    [],
    ["Field", "Value", "Count"],
    ...summary.byField.map((f) => [f.label, f.value, String(f.count)]),
    [],
    ["Hour", "Responses"],
    ...summary.peakHours.map((h) => [`${String(h.hour).padStart(2, "0")}:00`, String(h.count)]),
    [],
    ["Device", "Count"],
    ...summary.devices.map((d) => [d.name, String(d.count)]),
  ];
  return buildCsv(rows);
}

export function findContactField(fields: FormField[]): FormField | undefined {
  return (
    fields.find((f) => f.type === "phone") ??
    fields.find((f) => /contact|phone|mobile|whatsapp/i.test(f.label))
  );
}

export function findSchoolField(fields: FormField[]): FormField | undefined {
  return fields.find((f) => /school/i.test(f.label) && f.type === "short_text") ?? fields.find((f) => /school|name/i.test(f.label));
}

export function findPersonField(fields: FormField[]): FormField | undefined {
  return fields.find((f) => /person 1.*name|principal.*name|full name/i.test(f.label)) ?? fields.find((f) => f.type === "short_text");
}

export function contactsVcf(fields: FormField[], submissions: ExportSubmission[]): string {
  const phoneField = findContactField(fields);
  const schoolField = findSchoolField(fields);
  const personField = findPersonField(fields);
  const entries: string[] = [];
  for (const submission of submissions) {
    const rawPhone = phoneField ? String(submission.answers[phoneField.id] ?? "") : "";
    const phone = normalizePhone(rawPhone);
    if (!/^923\d{9}$/.test(phone)) continue;
    const school = schoolField ? String(submission.answers[schoolField.id] ?? "") : "";
    const person = personField ? String(submission.answers[personField.id] ?? "") : "";
    const display = formatPhoneDisplay(phone);
    entries.push(
      [
        "BEGIN:VCARD",
        "VERSION:3.0",
        `N:;${escapeVcf(school || person)};;;`,
        `FN:${escapeVcf(school ? `${school}${person ? ` — ${person}` : ""}` : person)}`,
        `ORG:${escapeVcf(school)}`,
        `TEL;TYPE=CELL:+${phone}`,
        `NOTE:${escapeVcf(`Voice Forms ${submission.refNo} · ${display}`)}`,
        "END:VCARD",
      ].join("\r\n"),
    );
  }
  return entries.join("\r\n");
}

export interface BackupPayload {
  exportedAt: string;
  platform: string;
  canonicalUrl: string;
  counts: { events: number; forms: number; submissions: number };
  events: unknown[];
  forms: unknown[];
  submissions: unknown[];
}

export function backupJson(payload: BackupPayload): string {
  return JSON.stringify({ ...payload, platform: SITE.name, canonicalUrl: SITE.canonicalUrl }, null, 2);
}
