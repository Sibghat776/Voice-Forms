import {
  defaultSettings,
  defaultTheme,
  newField,
  slugify,
  type FormField,
  type FormSettings,
  type FormTheme,
  type FieldType,
} from "./form-schema";
import type { FormTemplate } from "./templates";

export type BuilderStatus = "draft" | "published" | "closed";

export interface BuilderDoc {
  id: string | null;
  eventId: string;
  title: string;
  slug: string;
  status: BuilderStatus;
  fields: FormField[];
  theme: FormTheme;
  settings: FormSettings;
}

export interface BuilderEvent {
  id: string;
  name: string;
}

export function blankDoc(events: BuilderEvent[], eventId?: string): BuilderDoc {
  return {
    id: null,
    eventId: eventId && events.some((event) => event.id === eventId) ? eventId : (events[0]?.id ?? ""),
    title: "Untitled form",
    slug: "",
    status: "draft",
    fields: [],
    theme: { ...defaultTheme(), title: "Untitled form", subtitle: "A new Voice Forms form", description: "" },
    settings: defaultSettings(),
  };
}

export function withTemplate(doc: BuilderDoc, template: FormTemplate): BuilderDoc {
  return {
    ...doc,
    title: template.title,
    slug: doc.slug || slugify(template.title),
    fields: template.fields.map((field) => structuredCloneField(field)),
    theme: structuredCloneTheme(template.theme),
    settings: structuredCloneSettings(template.settings),
    status: "draft",
  };
}

export function structuredCloneField(field: FormField): FormField {
  return {
    ...field,
    options: field.options ? field.options.map((option) => ({ ...option })) : undefined,
    showIf: field.showIf ? { ...field.showIf } : null,
    fields: field.fields ? field.fields.map(structuredCloneField) : undefined,
  };
}

function structuredCloneTheme(theme: FormTheme): FormTheme {
  return {
    ...theme,
    organizerLines: theme.organizerLines.map((line) => ({ ...line })),
    logos: { ...theme.logos },
  };
}

function structuredCloneSettings(settings: FormSettings): FormSettings {
  return { ...settings, uniqueFields: [...settings.uniqueFields] };
}

/** Duplicate a field, regenerating every id and remapping internal conditions. */
export function duplicateField(field: FormField): FormField {
  const idMap = new Map<string, string>();
  const walk = (source: FormField): FormField => {
    const id = `f_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;
    idMap.set(source.id, id);
    return {
      ...structuredCloneField(source),
      id,
      fields: source.fields ? source.fields.map(walk) : undefined,
    };
  };
  const cloned = walk(field);
  const remap = (source: FormField) => {
    if (source.showIf?.fieldId) source.showIf.fieldId = idMap.get(source.showIf.fieldId) ?? source.showIf.fieldId;
    source.fields?.forEach(remap);
  };
  remap(cloned);
  return cloned;
}

export function addFieldToDoc(doc: BuilderDoc, type: FieldType): { doc: BuilderDoc; fieldId: string } {
  const field = newField(type, doc.fields.length);
  return { doc: { ...doc, fields: [...doc.fields, field] }, fieldId: field.id };
}

export function moveField(fields: FormField[], from: number, to: number): FormField[] {
  const next = [...fields];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function findField(fields: FormField[], id: string): FormField | undefined {
  return fields.find((field) => field.id === id);
}

export function updateField(fields: FormField[], id: string, patch: Partial<FormField>): FormField[] {
  return fields.map((field) => (field.id === id ? { ...field, ...patch } : field));
}

export function removeField(fields: FormField[], id: string): FormField[] {
  return fields.filter((field) => field.id !== id);
}

export const PALETTE_GROUPS: { label: string; types: FieldType[] }[] = [
  { label: "Text", types: ["short_text", "long_text"] },
  { label: "Contact & data", types: ["phone", "email", "number", "date", "time"] },
  { label: "Choice", types: ["select", "radio", "checkboxes", "designation", "yesno", "rating"] },
  { label: "Uploads", types: ["image", "signature", "file"] },
  { label: "Structure", types: ["section", "divider", "info", "repeater"] },
];

export const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  short_text: "Short text",
  long_text: "Long text",
  phone: "Phone",
  email: "Email",
  number: "Number",
  date: "Date",
  time: "Time",
  select: "Dropdown",
  radio: "Radio group",
  checkboxes: "Checkboxes",
  designation: "Designation chips",
  yesno: "Yes / No",
  rating: "Rating",
  image: "Image upload",
  signature: "Signature",
  file: "Photo upload",
  section: "Section heading",
  divider: "Divider",
  info: "Info block",
  repeater: "Repeater group",
};

export function newNestedField(): FormField {
  return newField("short_text", 0);
}
