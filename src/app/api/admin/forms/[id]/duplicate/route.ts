import { connectDB } from "@/lib/db";
import { FormModel } from "@/models";
import { ApiError, handleRouteError, logAudit, ok, requireAdmin } from "@/lib/api";
import { objectIdSchema, type FormField } from "@/lib/form-schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function cloneFields(fields: FormField[]): { fields: FormField[]; idMap: Map<string, string> } {
  const idMap = new Map<string, string>();
  const walk = (list: FormField[]): FormField[] =>
    list.map((field) => {
      const newId = `f_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;
      idMap.set(field.id, newId);
      return {
        ...field,
        id: newId,
        options: field.options ? field.options.map((option) => ({ ...option })) : undefined,
        showIf: field.showIf ? { ...field.showIf } : null,
        fields: field.fields ? walk(field.fields) : undefined,
      };
    });
  const cloned = walk(fields);
  const remapCondition = (list: FormField[]) => {
    for (const field of list) {
      if (field.showIf?.fieldId) {
        field.showIf.fieldId = idMap.get(field.showIf.fieldId) ?? field.showIf.fieldId;
      }
      if (field.fields) remapCondition(field.fields);
    }
  };
  remapCondition(cloned);
  return { fields: cloned, idMap };
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const denied = await requireAdmin(req);
    if (denied) return denied;
    const { id } = await params;
    const parsed = objectIdSchema.safeParse(id);
    if (!parsed.success) throw new ApiError(400, "INVALID_ID", "That form identifier is not valid.");

    await connectDB();
    const form = await FormModel.findById(id).lean();
    if (!form) throw new ApiError(404, "NOT_FOUND", "That form could not be found.");

    const { fields, idMap } = cloneFields((form.fields ?? []) as FormField[]);

    const baseSlug = `${form.slug}-copy`;
    let slug = baseSlug;
    let attempt = 1;
    while (await FormModel.exists({ slug })) {
      attempt += 1;
      slug = `${baseSlug}-${attempt}`;
    }

    const settings = {
      ...form.settings,
      uniqueFields: (form.settings?.uniqueFields ?? []).map((fieldId: string) => idMap.get(fieldId) ?? fieldId),
    };

    const created = await FormModel.create({
      eventId: form.eventId,
      title: `${form.title} (copy)`,
      slug,
      status: "draft",
      schemaVersion: 1,
      fields,
      theme: form.theme,
      settings,
    });

    await logAudit("form.duplicated", created.slug, { form: String(created._id), source: String(form._id) });
    return ok({ id: String(created._id), slug: created.slug }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
