import { connectDB } from "@/lib/db";
import { EventModel, FormModel, SubmissionModel } from "@/models";
import { escapeRegex, handleRouteError, ok, requireAdmin } from "@/lib/api";
import type { FormField } from "@/lib/form-schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const denied = await requireAdmin(req);
    if (denied) return denied;

    const url = new URL(req.url);
    const query = (url.searchParams.get("q") ?? "").trim().slice(0, 80);
    if (query.length < 2) {
      return ok({ forms: [], events: [], submissions: [] }, { headers: { "Cache-Control": "no-store" } });
    }
    await connectDB();
    const safe = new RegExp(escapeRegex(query), "i");

    const [forms, events] = await Promise.all([
      FormModel.find({ $or: [{ title: safe }, { slug: safe }] })
        .select("title slug status fields")
        .limit(6)
        .lean(),
      EventModel.find({ $or: [{ name: safe }, { slug: safe }] })
        .select("name slug status")
        .limit(4)
        .lean(),
    ]);

    const schoolFieldIds: string[] = [];
    const allForms = await FormModel.find().select("fields").limit(40).lean();
    for (const form of allForms) {
      for (const field of (form.fields ?? []) as FormField[]) {
        if (field.type === "short_text" && /school|person|principal|name/i.test(field.label)) {
          schoolFieldIds.push(field.id);
        }
      }
    }

    const answerConditions = [...new Set(schoolFieldIds)].slice(0, 20).map((id) => ({ [`answers.${id}`]: safe }));
    const submissions = await SubmissionModel.find({
      $or: [{ refNo: safe }, ...answerConditions],
    })
      .select("refNo answers formId")
      .sort({ createdAt: -1 })
      .limit(6)
      .lean();

    const formTitles = new Map(forms.map((form) => [String(form._id), form.title]));
    const remainingIds = submissions.map((s) => s.formId).filter((id) => !formTitles.has(String(id)));
    if (remainingIds.length > 0) {
      const extra = await FormModel.find({ _id: { $in: remainingIds } }).select("title").lean();
      for (const form of extra) formTitles.set(String(form._id), form.title);
    }

    return ok(
      {
        forms: forms.map((form) => ({ id: String(form._id), title: form.title, slug: form.slug, status: form.status })),
        events: events.map((event) => ({ id: String(event._id), name: event.name })),
        submissions: submissions.map((submission) => {
          const answers = submission.answers as Record<string, unknown>;
          const firstText = Object.values(answers).find((value) => typeof value === "string" && value.trim().length > 0);
          return {
            id: String(submission._id),
            refNo: submission.refNo,
            label: `${formTitles.get(String(submission.formId)) ?? "Response"}${
              firstText ? ` · ${String(firstText).slice(0, 48)}` : ""
            }`,
          };
        }),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return handleRouteError(error);
  }
}
