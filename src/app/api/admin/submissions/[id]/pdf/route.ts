import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { EventModel, FormModel, SubmissionModel } from "@/models";
import { ApiError, handleRouteError, logAudit, requireAdmin } from "@/lib/api";
import { objectIdSchema } from "@/lib/form-schema";
import { hitRateLimit, rateLimitHeaders } from "@/lib/rate-limit";
import { clientIp, hashIp } from "@/lib/tokens";
import { renderResponsePdf, toPdfForm, pdfFileName } from "@/lib/pdf/generate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const denied = await requireAdmin(req);
    if (denied) return denied;
    const { id } = await params;
    if (!objectIdSchema.safeParse(id).success) throw new ApiError(400, "INVALID_ID", "Invalid response identifier.");

    const limited = await hitRateLimit(`pdf-single:${hashIp(clientIp(req.headers))}`, 60, 60 * 60 * 1000);
    if (!limited.allowed) {
      return NextResponse.json(
        { ok: false, error: { code: "RATE_LIMITED", message: "Too many PDF downloads. Please wait a moment." } },
        { status: 429, headers: rateLimitHeaders(limited) },
      );
    }

    await connectDB();
    const submission = await SubmissionModel.findById(id).lean();
    if (!submission) throw new ApiError(404, "NOT_FOUND", "That response could not be found.");
    const [form, event] = await Promise.all([
      FormModel.findById(submission.formId).lean(),
      EventModel.findById(submission.eventId).select("name").lean(),
    ]);
    if (!form) throw new ApiError(404, "NOT_FOUND", "The form for this response no longer exists.");

    const buffer = await renderResponsePdf(toPdfForm(form, event?.name ?? "Voice of Private Schools Association"), {
      refNo: submission.refNo,
      createdAt: submission.createdAt,
      status: submission.status,
      answers: submission.answers as Record<string, unknown>,
    });

    await logAudit("export.single_pdf", submission.refNo);
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${pdfFileName(`response-${submission.refNo}`)}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
