import { NextResponse } from "next/server";
import { ApiError, handleRouteError, logAudit, requireAdmin } from "@/lib/api";
import { getAnalytics } from "@/lib/analytics";
import { analyticsCsv } from "@/lib/exports";
import { attachmentHeaders } from "@/lib/export-server";
import { renderAnalyticsPdf, pdfFileName } from "@/lib/pdf/generate";
import { clientIp, hashIp } from "@/lib/tokens";
import { hitRateLimit, rateLimitHeaders } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  try {
    const denied = await requireAdmin(req);
    if (denied) return denied;

    const limited = await hitRateLimit(`export-analytics:${hashIp(clientIp(req.headers))}`, 10, 60 * 60 * 1000);
    if (!limited.allowed) {
      return NextResponse.json(
        { ok: false, error: { code: "RATE_LIMITED", message: "Too many exports. Please wait a little while." } },
        { status: 429, headers: rateLimitHeaders(limited) },
      );
    }

    const url = new URL(req.url);
    const format = url.searchParams.get("format") === "pdf" ? "pdf" : "csv";
    const data = await getAnalytics(url.searchParams.get("formId"));
    if (!data.form) throw new ApiError(404, "NO_FORM", "There is no form to analyse yet.");

    if (format === "csv") {
      const csv = analyticsCsv({
        formTitle: data.form.title,
        total: data.total,
        byStatus: data.byStatus,
        byDay: data.byDay,
        byField: data.fields.flatMap((field) => field.values.map((value) => ({ label: field.label, value: value.value, count: value.count }))),
        peakHours: data.peakHours,
        devices: data.devices,
      });
      await logAudit("export.analytics_csv", data.form.slug, { responses: data.total });
      return new NextResponse(csv, {
        headers: attachmentHeaders(pdfFileName(`${data.form.slug}-analytics`, new Date()).replace(/\.pdf$/, ".csv"), "text/csv; charset=utf-8"),
      });
    }

    const buffer = await renderAnalyticsPdf({
      formTitle: data.form.title,
      eventName: data.form.eventName,
      total: data.total,
      byStatus: data.byStatus,
      byDay: data.byDay,
      peakHours: data.peakHours,
      devices: data.devices,
      fields: data.fields.map((field) => ({
        label: field.label,
        type: field.type,
        answered: field.answered,
        completion: field.completion,
        values: field.values,
      })),
      funnel: data.funnel,
      generatedAt: new Date(),
    });

    await logAudit("export.analytics_pdf", data.form.slug, { responses: data.total });
    return new NextResponse(new Uint8Array(buffer), {
      headers: attachmentHeaders(pdfFileName(`${data.form.slug}-analytics`, new Date()), "application/pdf"),
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
