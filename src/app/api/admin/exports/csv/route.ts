import { NextResponse } from "next/server";
import { ApiError, handleRouteError, logAudit, requireAdmin } from "@/lib/api";
import { loadExportBundle, attachmentHeaders } from "@/lib/export-server";
import { submissionsCsv } from "@/lib/exports";
import type { FormField } from "@/lib/form-schema";
import { pdfFileName } from "@/lib/pdf/generate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const denied = await requireAdmin(req);
    if (denied) return denied;
    const url = new URL(req.url);
    const bundle = await loadExportBundle(url, 5000);
    if (bundle.submissions.length === 0) throw new ApiError(404, "NO_DATA", "There are no responses to export.");

    const fields = (bundle.forms[0]?.fields ?? []) as FormField[];
    const csv = submissionsCsv(
      fields,
      bundle.submissions.map((submission) => ({
        refNo: submission.refNo,
        createdAt: submission.createdAt,
        status: submission.status,
        note: submission.note,
        answers: submission.answers,
      })),
    );

    await logAudit("export.csv", bundle.formId ?? bundle.eventId ?? "all", { responses: bundle.submissions.length });
    return new NextResponse(csv, {
      headers: attachmentHeaders(pdfFileName("voice-forms-responses", new Date()).replace(/\.pdf$/, ".csv"), "text/csv; charset=utf-8"),
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
