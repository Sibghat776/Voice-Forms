import { connectDB } from "@/lib/db";
import { EventModel, FormModel, SubmissionModel } from "@/models";
import { ApiError, handleRouteError } from "@/lib/api";
import { objectIdSchema } from "@/lib/form-schema";
import { clientIp, hashIp, verifyReceiptToken } from "@/lib/tokens";
import { hitRateLimit, rateLimitHeaders } from "@/lib/rate-limit";
import { renderReceiptPdf, toPdfForm } from "@/lib/pdf/generate";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const parsed = objectIdSchema.safeParse(id);
    if (!parsed.success) throw new ApiError(400, "INVALID_ID", "That receipt link is not valid.");

    const limited = await hitRateLimit(`receipt:${hashIp(clientIp(req.headers))}`, 30, 60 * 60 * 1000);
    if (!limited.allowed) {
      return NextResponse.json(
        { ok: false, error: { code: "RATE_LIMITED", message: "Too many downloads. Please try again later." } },
        { status: 429, headers: rateLimitHeaders(limited) },
      );
    }

    const token = new URL(req.url).searchParams.get("token");
    const valid = verifyReceiptToken(id, token);
    if (!valid) throw new ApiError(403, "INVALID_TOKEN", "This receipt link has expired or is not valid.");

    await connectDB();
    const submission = await SubmissionModel.findById(id).lean();
    if (!submission) throw new ApiError(404, "NOT_FOUND", "That response could not be found.");

    const [form, event] = await Promise.all([
      FormModel.findById(submission.formId).lean(),
      EventModel.findById(submission.eventId).lean(),
    ]);
    if (!form) throw new ApiError(404, "NOT_FOUND", "That form could not be found.");

    const buffer = await renderReceiptPdf(
      toPdfForm(form, event?.name ?? "Voice of Private Schools Association"),
      {
        refNo: submission.refNo,
        createdAt: submission.createdAt,
        status: submission.status,
        answers: submission.answers as Record<string, unknown>,
      },
    );

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="receipt-${submission.refNo}.pdf"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
