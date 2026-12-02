import { NextResponse } from "next/server";
import { ApiError, handleRouteError, logAudit, requireAdmin } from "@/lib/api";
import { attachmentHeaders, loadExportBundle } from "@/lib/export-server";
import { contactsVcf } from "@/lib/exports";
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
    if (bundle.submissions.length === 0) throw new ApiError(404, "NO_DATA", "There are no contacts to export.");

    const fields = (bundle.forms[0]?.fields ?? []) as FormField[];
    const vcf = contactsVcf(
      fields,
      bundle.submissions.map((submission) => ({
        refNo: submission.refNo,
        createdAt: submission.createdAt,
        status: submission.status,
        answers: submission.answers,
      })),
    );
    if (!vcf.trim()) throw new ApiError(404, "NO_CONTACTS", "No valid phone numbers were found in these responses.");

    await logAudit("export.vcf", bundle.formId ?? "all", { responses: bundle.submissions.length });
    return new NextResponse(vcf, {
      headers: attachmentHeaders(pdfFileName("voice-forms-contacts", new Date()).replace(/\.pdf$/, ".vcf"), "text/vcard; charset=utf-8"),
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
