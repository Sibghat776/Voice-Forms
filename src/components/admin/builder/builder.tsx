"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  AlignLeft,
  ArrowLeft,
  BadgeCheck,
  CalendarDays,
  Camera,
  Check,
  ChevronDown,
  CircleDot,
  Clock,
  Copy,
  Eye,
  GripVertical,
  Hash,
  Image as ImageIcon,
  Info,
  Layers,
  ListChecks,
  Loader2,
  Mail,
  Minus,
  Monitor,
  PenLine,
  Phone,
  Plus,
  Redo2,
  Share2,
  Smartphone,
  Sparkles,
  Star,
  Tablet,
  Trash2,
  ToggleLeft,
  Type,
  Undo2,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type { FieldType, FormField } from "@/lib/form-schema";
import { isInputField, slugify } from "@/lib/form-schema";
import {
  FIELD_TYPE_LABELS,
  PALETTE_GROUPS,
  addFieldToDoc,
  duplicateField,
  moveField,
  removeField,
  updateField,
  withTemplate,
  type BuilderDoc,
  type BuilderEvent,
} from "@/lib/builder";
import { formTemplates } from "@/lib/templates";
import { Button, Badge } from "@/components/ui/primitives";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { FormRunner } from "@/components/forms/form-runner";
import { ShareDialog } from "../share-dialog";
import { PropertiesPanel, type PanelTab } from "./properties";

type Device = "desktop" | "tablet" | "mobile";

const ICONS: Record<FieldType, React.ComponentType<{ className?: string }>> = {
  short_text: Type,
  long_text: AlignLeft,
  phone: Phone,
  email: Mail,
  number: Hash,
  date: CalendarDays,
  time: Clock,
  select: ChevronDown,
  radio: CircleDot,
  checkboxes: ListChecks,
  designation: BadgeCheck,
  yesno: ToggleLeft,
  rating: Star,
  image: ImageIcon,
  signature: PenLine,
  file: Camera,
  section: Type,
  divider: Minus,
  info: Info,
  repeater: Layers,
};

interface Props {
  events: BuilderEvent[];
  initial: BuilderDoc;
  isNew: boolean;
}

export function FormBuilder({ events, initial, isNew }: Props) {
  const router = useRouter();
  const { toast } = useToast();
  const [doc, setDoc] = useState<BuilderDoc>(initial);
  const docRef = useRef<BuilderDoc>(initial);

  const [selectedId, setSelectedId] = useState<string | null>(initial.fields[0]?.id ?? null);
  const [tab, setTab] = useState<PanelTab>("field");
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [history, setHistory] = useState<{ past: BuilderDoc[]; future: BuilderDoc[] }>({ past: [], future: [] });
  const [previewOpen, setPreviewOpen] = useState(false);
  const [device, setDevice] = useState<Device>("desktop");
  const [templateOpen, setTemplateOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [slugTouched, setSlugTouched] = useState(Boolean(initial.slug));
  const savedJsonRef = useRef(JSON.stringify(initial));
  const saveQueueRef = useRef<Promise<boolean>>(Promise.resolve(true));

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const selected = useMemo(() => doc.fields.find((field) => field.id === selectedId) ?? null, [doc.fields, selectedId]);

  const commit = useCallback((next: BuilderDoc | ((current: BuilderDoc) => BuilderDoc)) => {
    const current = docRef.current;
    const value = typeof next === "function" ? next(current) : next;
    if (value === current) return;
    docRef.current = value;
    setDoc(value);
    setDirty(true);
    setHistory((historyValue) => ({ past: [...historyValue.past.slice(-59), current], future: [] }));
  }, []);

  const canSave = Boolean(doc.eventId && doc.title.trim().length >= 2 && (doc.slug || slugify(doc.title)).length >= 2);

  const persist = useCallback(
    (override?: Partial<BuilderDoc>): Promise<boolean> => {
      const task = saveQueueRef.current.then(async (): Promise<boolean> => {
      const snapshot: BuilderDoc = { ...docRef.current, ...override };
      if (!snapshot.eventId) {
        setSaveError("Choose an event before saving.");
        return false;
      }
      if (snapshot.title.trim().length < 2) {
        setSaveError("Give the form a title of at least two characters.");
        return false;
      }
      const slug = (snapshot.slug || slugify(snapshot.title)).trim();
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
        setSaveError("The public link must use lowercase letters, numbers and single hyphens.");
        return false;
      }
      setSaving(true);
      setSaveError(null);
      try {
        const body = {
          eventId: snapshot.eventId,
          title: snapshot.title.trim(),
          slug,
          status: snapshot.status,
          fields: snapshot.fields,
          theme: snapshot.theme,
          settings: snapshot.settings,
        };
        const response = await fetch(snapshot.id ? `/api/admin/forms/${snapshot.id}` : "/api/admin/forms", {
          method: snapshot.id ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const payload = (await response.json()) as
          | { ok: true; data?: { id?: string } }
          | { ok: false; error: { message: string } };
        if (!response.ok || !payload.ok) {
          setSaveError(!payload.ok ? payload.error.message : "Could not save the form.");
          toast(!payload.ok ? payload.error.message : "Could not save the form.", "error");
          return false;
        }
        const json = JSON.stringify(docRef.current);
        savedJsonRef.current = json;
        if (JSON.stringify(docRef.current) === json) setDirty(false);
        setLastSaved(new Date());
        setSaveError(null);
        if (!snapshot.id) {
          const createdId = payload.ok ? payload.data?.id : undefined;
          if (createdId) {
            const withId = { ...docRef.current, id: createdId, slug, eventId: snapshot.eventId };
            docRef.current = withId;
            setDoc(withId);
            window.history.replaceState(null, "", `/admin/forms/${createdId}/edit`);
          }
        }
        return true;
      } catch {
        setSaveError("Could not reach the server. Your work stays in this tab.");
        return false;
      } finally {
        setSaving(false);
      }
      });
      saveQueueRef.current = task.catch(() => false);
      return task;
    },
    [toast],
  );

  useEffect(() => {
    if (!dirty || !canSave) return;
    const timer = window.setTimeout(() => {
      void persist();
    }, 1300);
    return () => window.clearTimeout(timer);
  }, [doc, dirty, canSave, persist]);

  useEffect(() => {
    if (!dirty) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const restore = (value: BuilderDoc, past: BuilderDoc[], future: BuilderDoc[]) => {
    docRef.current = value;
    setDoc(value);
    setDirty(true);
    setHistory({ past, future });
  };

  const undo = () => {
    if (history.past.length === 0) return;
    const previous = history.past[history.past.length - 1];
    restore(previous, history.past.slice(0, -1), [docRef.current, ...history.future]);
  };

  const redo = () => {
    if (history.future.length === 0) return;
    const next = history.future[0];
    restore(next, [...history.past, docRef.current], history.future.slice(1));
  };

  const addField = (type: FieldType) => {
    const result = addFieldToDoc(docRef.current, type);
    commit(result.doc);
    setSelectedId(result.fieldId);
    setTab("field");
    setPaletteOpen(false);
  };

  const patchField = (patch: Partial<FormField>) => {
    if (!selectedId) return;
    commit((current) => ({ ...current, fields: updateField(current.fields, selectedId, patch) }));
  };

  const patchDoc = (patch: Partial<BuilderDoc>) => {
    if (patch.slug !== undefined) setSlugTouched(true);
    if (patch.title !== undefined && !slugTouched) {
      commit((current) => ({ ...current, ...patch, slug: slugify(patch.title as string) }));
      return;
    }
    commit((current) => ({ ...current, ...patch }));
  };

  const patchTheme = (patch: Partial<BuilderDoc["theme"]>) =>
    commit((current) => ({ ...current, theme: { ...current.theme, ...patch } }));

  const patchSettings = (patch: Partial<BuilderDoc["settings"]>) =>
    commit((current) => ({ ...current, settings: { ...current.settings, ...patch } }));

  const addNested = (type: FieldType) => {
    if (!selected) return;
    const template = addFieldToDoc({ ...docRef.current, fields: selected.fields ?? [] }, type);
    patchField({ fields: template.doc.fields });
  };

  const patchNested = (id: string, patch: Partial<FormField>) => {
    if (!selected) return;
    patchField({ fields: (selected.fields ?? []).map((field) => (field.id === id ? { ...field, ...patch } : field)) });
  };

  const removeNestedField = (id: string) => {
    if (!selected) return;
    patchField({ fields: (selected.fields ?? []).filter((field) => field.id !== id) });
  };

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const from = doc.fields.findIndex((field) => field.id === active.id);
    const to = doc.fields.findIndex((field) => field.id === over.id);
    if (from < 0 || to < 0) return;
    commit((current) => ({ ...current, fields: arrayMove(current.fields, from, to) }));
  };

  const confirmDelete = () => {
    if (!deleteId) return;
    commit((current) => ({
      ...current,
      fields: removeField(current.fields, deleteId).map((field) =>
        field.showIf?.fieldId === deleteId ? { ...field, showIf: null } : field,
      ),
    }));
    if (selectedId === deleteId) setSelectedId(null);
    setDeleteId(null);
  };

  const applyTemplate = (templateId: string) => {
    const template = formTemplates().find((entry) => entry.id === templateId);
    if (!template) return;
    const next = withTemplate(docRef.current, template);
    commit(next);
    setSelectedId(next.fields[0]?.id ?? null);
    setTemplateOpen(false);
    setSlugTouched(true);
    toast(`Started from “${template.name}”.`, "success");
  };

  const changeStatus = async (status: BuilderDoc["status"]) => {
    if (status === "published" && !doc.fields.some((field) => isInputField(field.type))) {
      toast("Add at least one field before publishing.", "error");
      return;
    }
    setPublishing(true);
    const next = { ...docRef.current, status };
    docRef.current = next;
    setDoc(next);
    const okSaved = await persist({ status });
    setPublishing(false);
    if (okSaved) {
      toast(status === "published" ? "Form published." : status === "closed" ? "Form closed." : "Form saved as draft.", "success");
      setDirty(false);
    }
  };

  const duplicateForm = async () => {
    if (!doc.id) return;
    try {
      const response = await fetch(`/api/admin/forms/${doc.id}/duplicate`, { method: "POST" });
      const payload = (await response.json()) as { ok: true; data: { id: string } } | { ok: false; error: { message: string } };
      if (!response.ok || !payload.ok) throw new Error(!payload.ok ? payload.error.message : "Could not duplicate the form.");
      toast("Duplicated as a new draft.", "success");
      router.push(`/admin/forms/${payload.data.id}/edit`);
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not duplicate the form.", "error");
    }
  };

  const savedLabel = saving ? "Saving…" : dirty ? "Unsaved changes" : lastSaved ? "All changes saved" : isNew ? "Not saved yet" : "Saved";

  return (
    <div className="min-w-0">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Link href="/admin/forms" className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--muted)] transition hover:text-teal-700">
          <ArrowLeft className="size-3.5" /> Forms
        </Link>
        <span className="text-[var(--border-strong)]">/</span>
        <Badge tone={doc.status === "published" ? "teal" : doc.status === "closed" ? "crimson" : "neutral"}>{doc.status}</Badge>
        <span className="ml-auto flex items-center gap-1.5 text-[11px] text-[var(--muted)]" aria-live="polite">
          {saving ? <Loader2 className="size-3 animate-spin" /> : dirty ? <span className="size-1.5 rounded-full bg-gold-500" /> : <Check className="size-3 text-emerald-600" />}
          {savedLabel}
        </span>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input
          value={doc.title}
          onChange={(event) => patchDoc({ title: event.target.value })}
          aria-label="Form title"
          className="h-10 min-w-[180px] flex-1 rounded-lg border border-transparent bg-transparent px-1 font-serif text-xl text-[var(--foreground)] outline-none transition hover:border-[var(--border)] focus:border-teal-500 focus:bg-[var(--surface)] sm:text-2xl"
        />
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            variant="ghost"
            size="icon"
            onClick={undo}
            disabled={history.past.length === 0}
            aria-label="Undo"
            title="Undo"
          >
            <Undo2 className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={redo}
            disabled={history.future.length === 0}
            aria-label="Redo"
            title="Redo"
          >
            <Redo2 className="size-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={() => setPreviewOpen(true)} icon={<Eye className="size-3.5" />}>
            Preview
          </Button>
          <Button variant="outline" size="sm" onClick={() => setShareOpen(true)} disabled={!doc.id} icon={<Share2 className="size-3.5" />}>
            Share
          </Button>
          <Button variant="outline" size="sm" onClick={() => setTemplateOpen(true)} icon={<Sparkles className="size-3.5" />}>
            Template
          </Button>
          {doc.status === "published" ? (
            <Button variant="subtle" size="sm" loading={publishing} onClick={() => void changeStatus("closed")}>
              Close form
            </Button>
          ) : (
            <Button variant="primary" size="sm" loading={publishing} onClick={() => void changeStatus("published")}>
              {doc.status === "closed" ? "Reopen & publish" : "Publish"}
            </Button>
          )}
        </div>
      </div>

      {saveError ? (
        <div className="mb-3 flex items-start justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-200">
          <span>{saveError}</span>
          <button type="button" onClick={() => setSaveError(null)} aria-label="Dismiss" className="shrink-0 opacity-60 hover:opacity-100">
            <X className="size-3.5" />
          </button>
        </div>
      ) : null}

      <div className="grid items-start gap-3 lg:grid-cols-[210px_minmax(0,1fr)_316px]">
        <aside className="surface hidden max-h-[calc(100dvh-190px)] overflow-y-auto p-2.5 lg:sticky lg:top-20 lg:block" aria-label="Field palette">
          <Palette onAdd={addField} />
        </aside>

        <div className="min-w-0">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
              Canvas · {doc.fields.length} field{doc.fields.length === 1 ? "" : "s"}
            </p>
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[11px] font-semibold lg:hidden"
            >
              <Plus className="size-3.5" /> Add field
            </button>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/40 p-2.5 sm:p-3">
            {doc.fields.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--surface)] px-5 py-14 text-center">
                <Layers className="size-7 text-teal-700 dark:text-teal-300" />
                <p className="mt-3 font-serif text-lg">Start with a field or a template</p>
                <p className="mt-1 max-w-sm text-xs leading-relaxed text-[var(--muted)]">
                  Add fields from the palette, or begin with the school registration template used by the Principals&apos;
                  Convention.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => setTemplateOpen(true)} icon={<Sparkles className="size-3.5" />}>
                    Choose a template
                  </Button>
                  <Button size="sm" onClick={() => setPaletteOpen(true)} icon={<Plus className="size-3.5" />}>
                    Add first field
                  </Button>
                </div>
              </div>
            ) : (
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
                <SortableContext items={doc.fields.map((field) => field.id)} strategy={verticalListSortingStrategy}>
                  <div className="space-y-2">
                    {doc.fields.map((field, index) => (
                      <SortableField
                        key={field.id}
                        field={field}
                        index={index}
                        selected={field.id === selectedId}
                        onSelect={() => {
                          setSelectedId(field.id);
                          setTab("field");
                        }}
                        onDuplicate={() => {
                          const clone = duplicateField(field);
                          commit((current) => {
                            const fields = [...current.fields];
                            fields.splice(index + 1, 0, clone);
                            return { ...current, fields };
                          });
                          setSelectedId(clone.id);
                        }}
                        onDelete={() => setDeleteId(field.id)}
                        onMove={(direction) => {
                          const target = index + direction;
                          if (target < 0 || target >= doc.fields.length) return;
                          commit((current) => ({ ...current, fields: moveField(current.fields, index, target) }));
                        }}
                        canMoveUp={index > 0}
                        canMoveDown={index < doc.fields.length - 1}
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            )}
          </div>

          <p className="mt-2 text-center text-[10px] text-[var(--muted)]">
            Drag the handle to reorder. Changes are autosaved after a moment.
          </p>
        </div>

        <div className="lg:sticky lg:top-20 lg:max-h-[calc(100dvh-190px)]">
          <PropertiesPanel
            doc={doc}
            events={events}
            tab={tab}
            setTab={setTab}
            selected={selected}
            patchField={patchField}
            patchDoc={patchDoc}
            patchTheme={patchTheme}
            patchSettings={patchSettings}
            addNested={addNested}
            patchNested={patchNested}
            removeNested={removeNestedField}
          />
          {doc.id ? (
            <div className="mt-2 flex gap-2">
              <Button variant="outline" size="sm" className="flex-1" onClick={() => void duplicateForm()} icon={<Copy className="size-3.5" />}>
                Duplicate form
              </Button>
              <a
                href={`/admin/responses?formId=${doc.id}`}
                className="inline-flex h-8 flex-1 items-center justify-center rounded-lg border border-[var(--border)] text-xs font-semibold transition hover:border-teal-500"
              >
                Responses
              </a>
            </div>
          ) : null}
        </div>
      </div>

      <AnimatePresence>
        {previewOpen ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[85] flex flex-col bg-teal-950/70 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label="Form preview"
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#0a1715] px-3 py-2.5 text-white">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/70">Live preview</p>
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: "desktop", icon: Monitor, label: "Desktop" },
                    { id: "tablet", icon: Tablet, label: "Tablet" },
                    { id: "mobile", icon: Smartphone, label: "Mobile" },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setDevice(item.id)}
                      aria-label={`${item.label} preview`}
                      aria-pressed={device === item.id}
                      className={`rounded-lg p-2 transition ${device === item.id ? "bg-white/15 text-white" : "text-white/50 hover:text-white"}`}
                    >
                      <Icon className="size-4" />
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  className="ml-2 inline-flex items-center gap-1 rounded-lg border border-white/20 px-2.5 py-1.5 text-xs font-semibold"
                >
                  <X className="size-3.5" /> Close
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-hidden">
              <div className="h-full overflow-y-auto px-2 py-3 sm:px-4">
                <div
                  className="mx-auto overflow-hidden rounded-xl shadow-2xl transition-[max-width] duration-300"
                  style={{ maxWidth: device === "mobile" ? 390 : device === "tablet" ? 768 : "100%" }}
                >
                  <FormRunner
                    preview
                    eventName={events.find((event) => event.id === doc.eventId)?.name ?? "Voice Forms"}
                    form={{
                      id: doc.id ?? "preview",
                      slug: doc.slug || "preview",
                      title: doc.title,
                      fields: doc.fields,
                      theme: doc.theme,
                      settings: doc.settings,
                    }}
                  />
                </div>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <Dialog open={templateOpen} onClose={() => setTemplateOpen(false)} title="Start from a template" description="This replaces the current fields and design.">
        <div className="space-y-2">
          {formTemplates().map((template) => (
            <button
              key={template.id}
              type="button"
              onClick={() => applyTemplate(template.id)}
              className="flex w-full items-start gap-3 rounded-xl border border-[var(--border)] p-3 text-left transition hover:border-teal-500 hover:bg-teal-50/40 dark:hover:bg-teal-400/5"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700 dark:bg-teal-400/10 dark:text-teal-300">
                <Sparkles className="size-4" />
              </span>
              <span>
                <span className="block text-sm font-semibold">{template.name}</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-[var(--muted)]">{template.description}</span>
              </span>
            </button>
          ))}
        </div>
      </Dialog>

      <Dialog open={paletteOpen} onClose={() => setPaletteOpen(false)} title="Add a field" size="md">
        <Palette onAdd={addField} />
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        onConfirm={confirmDelete}
        title="Delete this field?"
        description="The field and any answers already collected for it remain in past responses, but it will no longer appear on the form."
        confirmLabel="Delete field"
      />

      {doc.id ? <ShareDialog open={shareOpen} onClose={() => setShareOpen(false)} slug={doc.slug} title={doc.title} /> : null}
    </div>
  );
}

function Palette({ onAdd }: { onAdd: (type: FieldType) => void }) {
  return (
    <div className="space-y-3">
      {PALETTE_GROUPS.map((group) => (
        <div key={group.label}>
          <p className="mb-1 px-1 text-[9px] font-bold uppercase tracking-[0.16em] text-[var(--muted)]">{group.label}</p>
          <div className="grid grid-cols-1 gap-1">
            {group.types.map((type) => {
              const Icon = ICONS[type];
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => onAdd(type)}
                  className="group flex items-center gap-2 rounded-lg border border-transparent px-2 py-1.5 text-left text-[11.5px] font-medium text-[var(--foreground)] transition hover:border-teal-200 hover:bg-teal-50/60 dark:hover:border-teal-400/20 dark:hover:bg-teal-400/5"
                >
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-[var(--surface-muted)] text-teal-700 transition group-hover:bg-teal-700 group-hover:text-white dark:text-teal-300">
                    <Icon className="size-3" />
                  </span>
                  <span className="truncate">{FIELD_TYPE_LABELS[type]}</span>
                  <Plus className="ml-auto size-3 shrink-0 text-[var(--muted)] opacity-0 transition group-hover:opacity-100" />
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function SortableField({
  field,
  index,
  selected,
  onSelect,
  onDuplicate,
  onDelete,
  onMove,
  canMoveUp,
  canMoveDown,
}: {
  field: FormField;
  index: number;
  selected: boolean;
  onSelect: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onMove: (direction: -1 | 1) => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: field.id });
  const Icon = ICONS[field.type];

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`group relative rounded-xl border bg-[var(--surface)] p-2.5 transition ${
        selected ? "border-teal-500 ring-2 ring-teal-500/15" : "border-[var(--border)] hover:border-[var(--border-strong)]"
      } ${isDragging ? "z-10 shadow-lg" : ""}`}
      onClick={onSelect}
      role="button"
      tabIndex={0}
      aria-label={`Select field ${field.label}`}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect();
        }
      }}
    >
      <div className="flex items-start gap-2">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Drag ${field.label} to reorder`}
          className="mt-0.5 cursor-grab touch-none rounded p-1 text-[var(--muted)] transition hover:bg-black/5 active:cursor-grabbing dark:hover:bg-white/10"
          onClick={(event) => event.stopPropagation()}
        >
          <GripVertical className="size-3.5" />
        </button>
        <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-teal-50 text-teal-700 dark:bg-teal-400/10 dark:text-teal-300">
          <Icon className="size-3" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="truncate text-[12.5px] font-semibold">{field.label || "Untitled field"}</span>
            {field.required ? <span className="text-[10px] font-bold text-[var(--crimson)]">required</span> : null}
            <span className="rounded bg-[var(--surface-muted)] px-1 py-0.5 text-[8px] font-bold uppercase tracking-wide text-[var(--muted)]">
              {FIELD_TYPE_LABELS[field.type]}
            </span>
            {field.showIf?.fieldId ? (
              <span className="rounded bg-gold-50 px-1 py-0.5 text-[8px] font-bold uppercase tracking-wide text-gold-800 dark:bg-gold-400/10 dark:text-gold-200">
                conditional
              </span>
            ) : null}
          </div>
          <FieldMiniPreview field={field} />
        </div>
        <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onMove(-1);
            }}
            disabled={!canMoveUp}
            aria-label="Move field up"
            className="rounded p-1 text-[var(--muted)] hover:text-[var(--foreground)] disabled:opacity-30"
          >
            ↑
          </button>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onMove(1);
            }}
            disabled={!canMoveDown}
            aria-label="Move field down"
            className="rounded p-1 text-[var(--muted)] hover:text-[var(--foreground)] disabled:opacity-30"
          >
            ↓
          </button>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onDuplicate();
            }}
            aria-label="Duplicate field"
            className="rounded p-1 text-[var(--muted)] hover:text-teal-700"
          >
            <Copy className="size-3" />
          </button>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onDelete();
            }}
            aria-label="Delete field"
            className="rounded p-1 text-[var(--muted)] hover:text-[var(--danger)]"
          >
            <Trash2 className="size-3" />
          </button>
        </div>
        <span className="mt-0.5 text-[9px] font-semibold text-[var(--muted)]">{index + 1}</span>
      </div>
    </div>
  );
}

function FieldMiniPreview({ field }: { field: FormField }) {
  if (field.type === "divider") {
    return <div className="mt-2 flex items-center gap-2"><span className="h-px flex-1 bg-[var(--border)]" /><span className="size-1 rotate-45 bg-gold-400" /><span className="h-px flex-1 bg-[var(--border)]" /></div>;
  }
  if (field.type === "section") {
    return <p className="mt-1 text-[10px] uppercase tracking-wide text-[var(--muted)]">Section heading</p>;
  }
  if (field.type === "info") {
    return <p className="mt-1 line-clamp-1 text-[10px] text-[var(--muted)]">{field.helper || "Information block"}</p>;
  }
  if (field.type === "repeater") {
    return (
      <p className="mt-1 text-[10px] text-[var(--muted)]">
        Repeated {field.repeatMin ?? 0}–{field.repeatMax ?? 5}× · {(field.fields ?? []).length} nested fields
      </p>
    );
  }
  if (["image", "signature", "file"].includes(field.type)) {
    return (
      <div className="mt-1.5 flex h-8 items-center justify-center gap-1.5 rounded-md border border-dashed border-[var(--border-strong)] text-[9px] text-[var(--muted)]">
        <Camera className="size-3" /> {field.accept === "signature" ? "Signature pad" : "Image upload"}
      </div>
    );
  }
  if (["select", "radio", "checkboxes", "designation"].includes(field.type)) {
    return (
      <div className="mt-1.5 flex flex-wrap gap-1">
        {(field.options ?? []).slice(0, 4).map((option) => (
          <span key={option.value} className="rounded-full border border-[var(--border)] px-1.5 py-0.5 text-[9px] text-[var(--muted)]">
            {option.label}
          </span>
        ))}
        {(field.options?.length ?? 0) > 4 ? <span className="text-[9px] text-[var(--muted)]">+{(field.options?.length ?? 0) - 4}</span> : null}
      </div>
    );
  }
  if (field.type === "rating") {
    return <div className="mt-1 flex gap-0.5">{Array.from({ length: field.max ?? 5 }).map((_, i) => <Star key={i} className="size-2.5 text-gold-400" />)}</div>;
  }
  if (field.type === "yesno") {
    return <div className="mt-1 flex gap-1"><span className="rounded border border-[var(--border)] px-2 py-0.5 text-[9px]">Yes</span><span className="rounded border border-[var(--border)] px-2 py-0.5 text-[9px]">No</span></div>;
  }
  return (
    <div className="mt-1.5 flex h-7 items-center rounded-md bg-[var(--surface-muted)] px-2 text-[10px] text-[var(--muted)]">
      {field.placeholder || (field.type === "long_text" ? "Long answer…" : "Short answer…")}
    </div>
  );
}
