import type { FormField } from "./form-schema";

export interface SubmissionSummary {
  school: string;
  person: string;
  phone: string;
  address: string;
}

export function summarizeAnswers(fields: FormField[], answers: Record<string, unknown>): SubmissionSummary {
  const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
  const schoolField =
    fields.find((f) => /school/i.test(f.label) && f.type === "short_text") ??
    fields.find((f) => /school|institution/i.test(f.label));
  const personField =
    fields.find((f) => /person 1.*name|principal.*name|full name|^name$/i.test(f.label)) ??
    fields.find((f) => f.type === "short_text");
  const phoneField = fields.find((f) => f.type === "phone") ?? fields.find((f) => /contact|phone|mobile/i.test(f.label));
  const addressField = fields.find((f) => /address/i.test(f.label));
  return {
    school: text(schoolField ? answers[schoolField.id] : ""),
    person: text(personField ? answers[personField.id] : ""),
    phone: text(phoneField ? answers[phoneField.id] : ""),
    address: text(addressField ? answers[addressField.id] : ""),
  };
}
