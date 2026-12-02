"use client";

import { Info, Plus, Trash2 } from "lucide-react";
import type { FieldType, FormField, FormTheme } from "@/lib/form-schema";
import { FIELD_TYPES, isInputField } from "@/lib/form-schema";
import type { BuilderDoc, BuilderEvent } from "@/lib/builder";
import { FIELD_TYPE_LABELS } from "@/lib/builder";
import { Field, Input, Segmented, Select, Switch, Textarea } from "@/components/ui/primitives";
import { ImageUpload } from "@/components/forms/image-upload";
import { PALETTE_PRESETS, type PalettePresetId } from "@/lib/config";
import { cn } from "@/lib/utils";

export type PanelTab = "field" | "form" | "design";

interface Props {
  doc: BuilderDoc;
  events: BuilderEvent[];
  tab: PanelTab;
  setTab: (tab: PanelTab) => void;
  selected: FormField | null;
  patchField: (patch: Partial<FormField>) => void;
  patchDoc: (patch: Partial<BuilderDoc>) => void;
  patchTheme: (patch: Partial<FormTheme>) => void;
  patchSettings: (patch: Partial<BuilderDoc["settings"]>) => void;
  addNested: (type: FieldType) => void;
  patchNested: (id: string, patch: Partial<FormField>) => void;
  removeNested: (id: string) => void;
}

const TABS: { id: PanelTab; label: string }[] = [
  { id: "field", label: "Field" },
  { id: "form", label: "Form" },
  { id: "design", label: "Design" },
];

export function PropertiesPanel({
  doc,
  events,
  tab,
  setTab,
  selected,
  patchField,
  patchDoc,
  patchTheme,
  patchSettings,
  addNested,
  patchNested,
  removeNested,
}: Props) {
  return (
    <aside className="surface flex h-full flex-col overflow-hidden" aria-label="Field and form properties">
      <div className="grid grid-cols-3 border-b border-[var(--border)]">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={cn(
              "border-b-2 px-2 py-2.5 text-[11px] font-bold uppercase tracking-wider transition",
              tab === item.id
                ? "border-teal-700 text-teal-800 dark:border-teal-400 dark:text-teal-200"
                : "border-transparent text-[var(--muted)] hover:text-[var(--foreground)]",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-3.5">
        {tab === "field" ? (
          selected ? (
            <FieldProperties
              field={selected}
              doc={doc}
              patch={patchField}
              addNested={addNested}
              patchNested={patchNested}
              removeNested={removeNested}
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center py-10 text-center">
              <Info className="size-5 text-[var(--muted)]" />
              <p className="mt-2 text-sm font-semibold">No field selected</p>
              <p className="mt-1 max-w-[220px] text-xs leading-relaxed text-[var(--muted)]">
                Add a field from the palette or click a field on the canvas to edit its label, validation and visibility.
              </p>
            </div>
          )
        ) : tab === "form" ? (
          <FormProperties doc={doc} events={events} patchDoc={patchDoc} patchSettings={patchSettings} />
        ) : (
          <DesignProperties doc={doc} patchTheme={patchTheme} />
        )}
      </div>
    </aside>
  );
}

function FieldProperties({
  field,
  doc,
  patch,
  addNested,
  patchNested,
  removeNested,
}: {
  field: FormField;
  doc: BuilderDoc;
  patch: (patch: Partial<FormField>) => void;
  addNested: (type: FieldType) => void;
  patchNested: (id: string, patch: Partial<FormField>) => void;
  removeNested: (id: string) => void;
}) {
  const supportsOptions = ["select", "radio", "checkboxes", "designation"].includes(field.type);
  const supportsPlaceholder = ["short_text", "long_text", "phone", "email", "number", "select"].includes(field.type);
  const supportsValidation = ["short_text", "long_text", "phone", "email"].includes(field.type);
  const supportsSizing = ["number", "rating"].includes(field.type);
  const otherFields = doc.fields.filter((entry) => entry.id !== field.id && isInputField(entry.type));

  const updateOption = (index: number, key: "label" | "value", value: string) => {
    const options = (field.options ?? []).map((option, optionIndex) =>
      optionIndex === index ? { ...option, [key]: value } : option,
    );
    patch({ options });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--muted)]">Field type</p>
          <p className="text-sm font-semibold">{FIELD_TYPE_LABELS[field.type]}</p>
        </div>
        <span className="rounded-full bg-teal-50 px-2 py-0.5 font-mono text-[9px] text-teal-800 dark:bg-teal-400/10 dark:text-teal-200">
          {field.id.slice(0, 10)}
        </span>
      </div>

      {["section", "divider", "info"].includes(field.type) ? (
        <>
          <Field label="Heading" htmlFor="prop-label">
            <Input id="prop-label" value={field.label} onChange={(event) => patch({ label: event.target.value })} />
          </Field>
          <Field label="Supporting text" htmlFor="prop-helper">
            <Textarea id="prop-helper" rows={3} value={field.helper ?? ""} onChange={(event) => patch({ helper: event.target.value })} />
          </Field>
        </>
      ) : (
        <>
          <Field label="Label" htmlFor="prop-label" required>
            <Input id="prop-label" value={field.label} onChange={(event) => patch({ label: event.target.value })} />
          </Field>
          <Field label="Helper text" htmlFor="prop-helper">
            <Textarea
              id="prop-helper"
              rows={2}
              value={field.helper ?? ""}
              onChange={(event) => patch({ helper: event.target.value })}
              placeholder="Shown beneath the label."
            />
          </Field>
          {supportsPlaceholder ? (
            <Field label="Placeholder" htmlFor="prop-placeholder">
              <Input
                id="prop-placeholder"
                value={field.placeholder ?? ""}
                onChange={(event) => patch({ placeholder: event.target.value })}
              />
            </Field>
          ) : null}
          {field.type !== "repeater" ? (
            <Switch label="Required" description="Respondents must complete this field." checked={field.required} onChange={(required) => patch({ required })} />
          ) : null}
        </>
      )}

      <Field label="Width" htmlFor="prop-width">
        <Segmented
          ariaLabel="Field width"
          value={field.width}
          onChange={(width) => patch({ width })}
          options={[
            { value: "full", label: "Full" },
            { value: "half", label: "Half" },
            { value: "third", label: "Third" },
          ]}
        />
      </Field>

      {supportsOptions ? (
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <p className="text-[13px] font-semibold">Options</p>
            <button
              type="button"
              onClick={() => patch({ options: [...(field.options ?? []), { label: "New option", value: `option-${(field.options?.length ?? 0) + 1}` }] })}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-800 hover:underline dark:text-teal-300"
            >
              <Plus className="size-3" /> Add
            </button>
          </div>
          <div className="space-y-2">
            {(field.options ?? []).map((option, index) => (
              <div key={index} className="flex items-center gap-1.5">
                <Input
                  value={option.label}
                  onChange={(event) => updateOption(index, "label", event.target.value)}
                  aria-label={`Option ${index + 1} label`}
                  className="h-8 text-xs"
                />
                <Input
                  value={option.value}
                  onChange={(event) => updateOption(index, "value", event.target.value)}
                  aria-label={`Option ${index + 1} value`}
                  className="h-8 w-24 font-mono text-[10px]"
                />
                <button
                  type="button"
                  onClick={() => patch({ options: (field.options ?? []).filter((_, optionIndex) => optionIndex !== index) })}
                  aria-label={`Remove option ${index + 1}`}
                  className="rounded p-1 text-[var(--muted)] transition hover:text-[var(--danger)]"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {supportsValidation ? (
        <div className="grid grid-cols-2 gap-2">
          <Field label="Min length" htmlFor="prop-minlen">
            <Input
              id="prop-minlen"
              type="number"
              min={0}
              value={field.minLength ?? ""}
              onChange={(event) => patch({ minLength: event.target.value ? Number(event.target.value) : undefined })}
            />
          </Field>
          <Field label="Max length" htmlFor="prop-maxlen">
            <Input
              id="prop-maxlen"
              type="number"
              min={0}
              value={field.maxLength ?? ""}
              onChange={(event) => patch({ maxLength: event.target.value ? Number(event.target.value) : undefined })}
            />
          </Field>
          <div className="col-span-2">
            <Field label="Custom pattern (regex)" htmlFor="prop-pattern" hint="Optional. Applied in addition to the built-in validation.">
              <Input
                id="prop-pattern"
                value={field.pattern ?? ""}
                onChange={(event) => patch({ pattern: event.target.value })}
                placeholder="^[A-Z]{2}-\\d{4}$"
                className="font-mono text-xs"
              />
            </Field>
          </div>
        </div>
      ) : null}

      {supportsSizing ? (
        <div className="grid grid-cols-2 gap-2">
          <Field label={field.type === "rating" ? "Stars" : "Minimum"} htmlFor="prop-min">
            <Input
              id="prop-min"
              type="number"
              value={field.min ?? ""}
              onChange={(event) => patch({ min: event.target.value ? Number(event.target.value) : undefined })}
            />
          </Field>
          <Field label={field.type === "rating" ? "Maximum" : "Maximum"} htmlFor="prop-max">
            <Input
              id="prop-max"
              type="number"
              value={field.max ?? ""}
              onChange={(event) => patch({ max: event.target.value ? Number(event.target.value) : undefined })}
            />
          </Field>
        </div>
      ) : null}

      {field.type === "long_text" ? (
        <Field label="Visible rows" htmlFor="prop-rows">
          <Input
            id="prop-rows"
            type="number"
            min={1}
            max={12}
            value={field.rows ?? 3}
            onChange={(event) => patch({ rows: Number(event.target.value) || 3 })}
          />
        </Field>
      ) : null}

      {["image", "file", "signature"].includes(field.type) ? (
        <Field label="Upload style" htmlFor="prop-accept">
          <Select
            id="prop-accept"
            value={field.accept ?? "photo"}
            onChange={(event) => patch({ accept: event.target.value as FormField["accept"] })}
          >
            <option value="photo">Photo or scan</option>
            <option value="stamp">School stamp (camera)</option>
            <option value="signature">Signature</option>
          </Select>
        </Field>
      ) : null}

      {field.type === "repeater" ? (
        <div className="rounded-lg border border-[var(--border)] p-2.5">
          <p className="mb-2 text-[13px] font-semibold">Repeater</p>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Minimum" htmlFor="prop-rep-min">
              <Input
                id="prop-rep-min"
                type="number"
                min={0}
                value={field.repeatMin ?? 0}
                onChange={(event) => patch({ repeatMin: Math.max(0, Number(event.target.value) || 0) })}
              />
            </Field>
            <Field label="Maximum" htmlFor="prop-rep-max">
              <Input
                id="prop-rep-max"
                type="number"
                min={1}
                value={field.repeatMax ?? 5}
                onChange={(event) => patch({ repeatMax: Math.max(1, Number(event.target.value) || 1) })}
              />
            </Field>
          </div>
          <Field label="Entry label" htmlFor="prop-rep-label" className="mt-2">
            <Input
              id="prop-rep-label"
              value={field.repeatLabel ?? "Entry"}
              onChange={(event) => patch({ repeatLabel: event.target.value })}
            />
          </Field>
          <div className="mt-3 space-y-2">
            {field.fields?.map((nested) => (
              <div key={nested.id} className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)]/40 p-2">
                <div className="flex items-center gap-1.5">
                  <Input
                    value={nested.label}
                    onChange={(event) => patchNested(nested.id, { label: event.target.value })}
                    className="h-8 text-xs"
                    aria-label="Nested field label"
                  />
                  <button
                    type="button"
                    onClick={() => removeNested(nested.id)}
                    aria-label="Remove nested field"
                    className="rounded p-1 text-[var(--muted)] hover:text-[var(--danger)]"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
                <div className="mt-1.5 flex items-center gap-1.5">
                  <Select
                    value={nested.type}
                    onChange={(event) => patchNested(nested.id, { type: event.target.value as FieldType })}
                    className="h-7 text-[10px]"
                    aria-label="Nested field type"
                  >
                    {FIELD_TYPES.filter((type) => type !== "repeater").map((type) => (
                      <option key={type} value={type}>
                        {FIELD_TYPE_LABELS[type]}
                      </option>
                    ))}
                  </Select>
                  <label className="flex shrink-0 items-center gap-1 text-[10px] text-[var(--muted)]">
                    <input
                      type="checkbox"
                      checked={nested.required}
                      onChange={(event) => patchNested(nested.id, { required: event.target.checked })}
                      className="accent-teal-700"
                    />
                    Required
                  </label>
                </div>
              </div>
            ))}
            <Select
              value=""
              onChange={(event) => {
                if (event.target.value) addNested(event.target.value as FieldType);
              }}
              className="h-8 text-[11px]"
              aria-label="Add nested field"
            >
              <option value="">+ Add nested field…</option>
              {FIELD_TYPES.filter((type) => type !== "repeater").map((type) => (
                <option key={type} value={type}>
                  {FIELD_TYPE_LABELS[type]}
                </option>
              ))}
            </Select>
          </div>
        </div>
      ) : null}

      <div className="rounded-lg border border-[var(--border)] p-2.5">
        <p className="mb-2 text-[13px] font-semibold">Conditional visibility</p>
        <div className="space-y-2">
          <Select
            aria-label="Show if field"
            value={field.showIf?.fieldId ?? ""}
            onChange={(event) =>
              patch({
                showIf: event.target.value
                  ? { fieldId: event.target.value, operator: field.showIf?.operator ?? "filled", value: field.showIf?.value ?? "" }
                  : null,
              })
            }
            className="h-8 text-[11px]"
          >
            <option value="">Always show</option>
            {otherFields.map((entry) => (
              <option key={entry.id} value={entry.id}>
                Show if “{entry.label}”
              </option>
            ))}
          </Select>
          {field.showIf?.fieldId ? (
            <>
              <Select
                aria-label="Condition"
                value={field.showIf.operator}
                onChange={(event) => patch({ showIf: { ...field.showIf!, operator: event.target.value as "equals" | "not_equals" | "filled" } })}
                className="h-8 text-[11px]"
              >
                <option value="filled">is filled in</option>
                <option value="equals">equals</option>
                <option value="not_equals">does not equal</option>
              </Select>
              {field.showIf.operator !== "filled" ? (
                <Input
                  value={field.showIf.value ?? ""}
                  onChange={(event) => patch({ showIf: { ...field.showIf!, value: event.target.value } })}
                  placeholder="Comparison value"
                  className="h-8 text-[11px]"
                  aria-label="Comparison value"
                />
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function FormProperties({
  doc,
  events,
  patchDoc,
  patchSettings,
}: {
  doc: BuilderDoc;
  events: BuilderEvent[];
  patchDoc: (patch: Partial<BuilderDoc>) => void;
  patchSettings: (patch: Partial<BuilderDoc["settings"]>) => void;
}) {
  const uniqueCandidates = doc.fields.filter((field) => ["short_text", "phone", "email", "number", "select", "designation"].includes(field.type));

  return (
    <div className="space-y-4">
      <Field label="Form title" htmlFor="form-title">
        <Input id="form-title" value={doc.title} onChange={(event) => patchDoc({ title: event.target.value })} />
      </Field>
      <Field label="Public link" htmlFor="form-slug" hint="Lowercase letters, numbers and hyphens only.">
        <div className="flex items-center gap-1 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] pl-2.5">
          <span className="shrink-0 text-[11px] text-[var(--muted)]">/f/</span>
          <input
            id="form-slug"
            value={doc.slug}
            onChange={(event) => patchDoc({ slug: event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-") })}
            className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none"
            placeholder="principals-convention-2026"
          />
        </div>
      </Field>
      <Field label="Event" htmlFor="form-event">
        <Select id="form-event" value={doc.eventId} onChange={(event) => patchDoc({ eventId: event.target.value })}>
          <option value="">Choose an event…</option>
          {events.map((event) => (
            <option key={event.id} value={event.id}>
              {event.name}
            </option>
          ))}
        </Select>
      </Field>

      <div className="rounded-lg border border-[var(--border)] p-2.5">
        <p className="mb-2 text-[13px] font-semibold">Reference numbers</p>
        <Field label="Prefix" htmlFor="settings-prefix" hint="Example: PC26 → PC26-0001">
          <Input
            id="settings-prefix"
            value={doc.settings.refPrefix}
            onChange={(event) => patchSettings({ refPrefix: event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12) })}
            maxLength={12}
          />
        </Field>
        <Field label="Submission cap" htmlFor="settings-cap" hint="Leave empty for unlimited." className="mt-2">
          <Input
            id="settings-cap"
            type="number"
            min={1}
            value={doc.settings.maxSubmissions ?? ""}
            onChange={(event) => patchSettings({ maxSubmissions: event.target.value ? Number(event.target.value) : null })}
            placeholder="Unlimited"
          />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Field label="Opens" htmlFor="settings-open">
          <Input
            id="settings-open"
            type="datetime-local"
            value={doc.settings.openAt ? doc.settings.openAt.slice(0, 16) : ""}
            onChange={(event) => patchSettings({ openAt: event.target.value || null })}
            className="text-xs"
          />
        </Field>
        <Field label="Closes" htmlFor="settings-close">
          <Input
            id="settings-close"
            type="datetime-local"
            value={doc.settings.closeAt ? doc.settings.closeAt.slice(0, 16) : ""}
            onChange={(event) => patchSettings({ closeAt: event.target.value || null })}
            className="text-xs"
          />
        </Field>
      </div>

      <div>
        <p className="mb-1.5 text-[13px] font-semibold">Unique values</p>
        <p className="mb-2 text-[11px] leading-relaxed text-[var(--muted)]">
          A response is rejected if one of these fields is already used in another response to this form.
        </p>
        <div className="space-y-1.5">
          {uniqueCandidates.length === 0 ? <p className="text-[11px] text-[var(--muted)]">Add a text or phone field first.</p> : null}
          {uniqueCandidates.map((field) => {
            const checked = doc.settings.uniqueFields.includes(field.id);
            return (
              <label key={field.id} className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(event) =>
                    patchSettings({
                      uniqueFields: event.target.checked
                        ? [...doc.settings.uniqueFields, field.id].slice(0, 10)
                        : doc.settings.uniqueFields.filter((id) => id !== field.id),
                    })
                  }
                  className="accent-teal-700"
                />
                {field.label}
              </label>
            );
          })}
        </div>
      </div>

      <Field label="Success message" htmlFor="settings-success">
        <Textarea
          id="settings-success"
          rows={3}
          value={doc.settings.successMessage}
          onChange={(event) => patchSettings({ successMessage: event.target.value })}
        />
      </Field>

      <Field label="Consent text" htmlFor="settings-consent">
        <Textarea
          id="settings-consent"
          rows={3}
          value={doc.settings.consentText}
          onChange={(event) => patchSettings({ consentText: event.target.value })}
        />
      </Field>

      <div className="space-y-3 rounded-lg border border-[var(--border)] p-2.5">
        <Switch label="Require consent" checked={doc.settings.requireConsent} onChange={(requireConsent) => patchSettings({ requireConsent })} />
        <Switch label="Show progress bar" checked={doc.settings.showProgress} onChange={(showProgress) => patchSettings({ showProgress })} />
        <Switch label="PDF receipt for submitter" checked={doc.settings.allowReceipt} onChange={(allowReceipt) => patchSettings({ allowReceipt })} />
        <Switch label="Allow another response" checked={doc.settings.allowAnother} onChange={(allowAnother) => patchSettings({ allowAnother })} />
      </div>
    </div>
  );
}

function DesignProperties({ doc, patchTheme }: { doc: BuilderDoc; patchTheme: (patch: Partial<FormTheme>) => void }) {
  const theme = doc.theme;
  const updateOrganizer = (index: number, patch: Partial<{ label: string; value: string }>) => {
    patchTheme({ organizerLines: theme.organizerLines.map((line, lineIndex) => (lineIndex === index ? { ...line, ...patch } : line)) });
  };

  return (
    <div className="space-y-4">
      <Field label="Palette preset" htmlFor="theme-preset">
        <Select
          id="theme-preset"
          value={theme.preset}
          onChange={(event) => patchTheme({ preset: event.target.value as PalettePresetId })}
        >
          {(Object.keys(PALETTE_PRESETS) as PalettePresetId[]).map((preset) => (
            <option key={preset} value={preset}>
              {PALETTE_PRESETS[preset].name}
            </option>
          ))}
        </Select>
      </Field>
      <div className="flex gap-1.5">
        <span className="h-6 flex-1 rounded" style={{ background: PALETTE_PRESETS[theme.preset].primary }} />
        <span className="h-6 flex-1 rounded" style={{ background: PALETTE_PRESETS[theme.preset].accent }} />
        <span className="h-6 flex-1 rounded border border-[var(--border)]" style={{ background: PALETTE_PRESETS[theme.preset].surface }} />
      </div>

      <Field label="Banner / organisation" htmlFor="theme-banner">
        <Input id="theme-banner" value={theme.bannerText} onChange={(event) => patchTheme({ bannerText: event.target.value })} />
      </Field>
      <Field label="Ribbon title" htmlFor="theme-title">
        <Input id="theme-title" value={theme.title} onChange={(event) => patchTheme({ title: event.target.value })} />
      </Field>
      <Field label="Subtitle ribbon" htmlFor="theme-subtitle">
        <Input id="theme-subtitle" value={theme.subtitle} onChange={(event) => patchTheme({ subtitle: event.target.value })} />
      </Field>
      <Field label="Description" htmlFor="theme-description">
        <Textarea id="theme-description" rows={3} value={theme.description} onChange={(event) => patchTheme({ description: event.target.value })} />
      </Field>
      <Field label="Section pill" htmlFor="theme-pill">
        <Input id="theme-pill" value={theme.sectionPill} onChange={(event) => patchTheme({ sectionPill: event.target.value })} />
      </Field>

      <div>
        <p className="mb-1.5 text-[13px] font-semibold">Organizer lines</p>
        <div className="space-y-2">
          {theme.organizerLines.map((line, index) => (
            <div key={index} className="space-y-1 rounded-md border border-[var(--border)] p-1.5">
              <Input
                value={line.label}
                onChange={(event) => updateOrganizer(index, { label: event.target.value })}
                className="h-7 text-[10px] uppercase"
                aria-label={`Organizer label ${index + 1}`}
              />
              <Input
                value={line.value}
                onChange={(event) => updateOrganizer(index, { value: event.target.value })}
                className="h-7 text-[10px]"
                aria-label={`Organizer value ${index + 1}`}
              />
            </div>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-1.5 text-[13px] font-semibold">VPSA logo</p>
        <ImageUpload
          value={theme.logos.vpsa}
          onChange={(vpsa) => patchTheme({ logos: { ...theme.logos, vpsa } })}
          label="VPSA logo"
          kind="stamp"
        />
        <p className="mt-1 text-[10px] text-[var(--muted)]">Leave empty to use the bundled association logo.</p>
      </div>
      <div>
        <p className="mb-1.5 text-[13px] font-semibold">Partner logo</p>
        <ImageUpload
          value={theme.logos.partner}
          onChange={(partner) => patchTheme({ logos: { ...theme.logos, partner } })}
          label="Partner logo"
          kind="stamp"
        />
        <p className="mt-1 text-[10px] text-[var(--muted)]">
          Without an uploaded logo, the builder shows a typographic wordmark instead of a drawn logo.
        </p>
      </div>
      <Field label="Partner wordmark" htmlFor="theme-wordmark">
        <Input id="theme-wordmark" value={theme.partnerWordmark} onChange={(event) => patchTheme({ partnerWordmark: event.target.value })} />
      </Field>
      <Field label="Footer note" htmlFor="theme-footer">
        <Input id="theme-footer" value={theme.footerNote} onChange={(event) => patchTheme({ footerNote: event.target.value })} />
      </Field>
    </div>
  );
}
