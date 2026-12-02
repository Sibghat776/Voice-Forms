import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { FormModel, EventModel } from "@/models";
import { ApiError, handleRouteError, logAudit, requireAdmin } from "@/lib/api";
import { clientIp, hashIp } from "@/lib/tokens";
import { hitRateLimit, rateLimitHeaders } from "@/lib/rate-limit";
import { loadExportBundle } from "@/lib/export-server";
import { renderBulkPdf, defaultBulkColumns, toPdfForm, pdfFileName } from "@/lib/pdf/generate";
import type { BulkColumn } from "@/lib/pdf/documents";
import type { FormField, FormTheme } from "@/lib/form-schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  try {
    const denied = await requireAdmin(req);
    if (denied) return denied;

    const limited = await hitRateLimit(`export-pdf:${hashIp(clientIp(req.headers))}`, 8, 60 * 60 * 1000);
    if (!limited.allowed) {
      return NextResponse.json(
        { ok: false, error: { code: "RATE_LIMITED", message: "Too many PDF exports. Please wait before generating another." } },
        { status: 429, headers: rateLimitHeaders(limited) },
      );
    }

    const url = new URL(req.url);
    const bundle = await loadExportBundle(url, 2000);
    if (bundle.submissions.length === 0) throw new ApiError(404, "NO_DATA", "There are no responses to include in this report.");

    await connectDB();
    const formId = url.searchParams.get("formId") ?? bundle.formId;
    if (!formId) throw new ApiError(400, "FORM_REQUIRED", "Choose a form to generate its report.");
    const form = await FormModel.findById(formId).lean();
    if (!form) throw new ApiError(404, "NOT_FOUND", "That form could not be found.");
    const event = await EventModel.findById(form.eventId).select("name").lean();

    const fields = (form.fields ?? []) as FormField[];
    let columns = defaultBulkColumns(fields);
    const requested = url.searchParams.get("columns");
    if (requested) {
      const keys = requested.split(",").map((key) => key.trim()).filter(Boolean).slice(0, 10);
      const chosen: BulkColumn[] = [{ key: "refNo", label: "Ref No", width: 8 }, { key: "createdAt", label: "Date", width: 9 }];
      for (const key of keys) {
        const field = fields.find((entry) => entry.id === key);
        if (!field) continue;
        chosen.push({
          key: field.id,
          label: field.label.replace(/\s*—.*$/, "").slice(0, 26),
          width: field.type === "long_text" ? 18 : 12,
          phone: field.type === "phone",
        });
      }
      chosen.push({ key: "status", label: "Status", width: 8 });
      const total = chosen.reduce((sum, column) => sum + column.width, 0);
      columns = chosen.map((column) => ({ ...column, width: Math.round((column.width / total) * 100) }));
    }

    const matching = bundle.submissions.filter((submission) => String(submission.formId) === String(form._id));
    const buffer = await renderBulkPdf({
      form: toPdfForm(
        { title: form.title, slug: form.slug, fields, theme: form.theme as FormTheme },
        event?.name ?? bundle.eventName,
      ),
      submissions:
        matching.length > 0
          ? matching.map((submission) => ({
              refNo: submission.refNo,
              createdAt: submission.createdAt,
              status: submission.status,
              answers: submission.answers,
            }))
          : bundle.submissions.map((submission) => ({
              refNo: submission.refNo,
              createdAt: submission.createdAt,
              status: submission.status,
              answers: submission.answers,
            })),
      columns,
    });

    await logAudit("export.pdf", form.slug, {
      responses: matching.length || bundle.submissions.length,
      form: String(form._id),
    });

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${pdfFileName(`${form.slug}-report`)}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
