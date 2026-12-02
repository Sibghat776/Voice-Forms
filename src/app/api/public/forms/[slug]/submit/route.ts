import { NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { FormModel, SubmissionModel, CounterModel, FormEventModel } from "@/models";
import { validateAnswers, collectFiles, type FormField } from "@/lib/form-schema";
import { ApiError, assertNoOperators, fail, handleRouteError, ok, parseJson, requireSameOrigin } from "@/lib/api";
import { hitRateLimit, rateLimitHeaders } from "@/lib/rate-limit";
import { clientIp, createReceiptToken, hashIp, userAgentFamily } from "@/lib/tokens";
import { logAudit } from "@/lib/api";
import { clearStatsCache } from "@/lib/stats";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const submitSchema = z.object({
  answers: z.record(z.string(), z.unknown()),
  consent: z.boolean().optional().default(false),
  website: z.string().max(200).optional().default(""),
  elapsedMs: z.number().min(0).max(86_400_000).optional().default(0),
  sessionId: z.string().max(80).optional().default(""),
});

function refNo(prefix: string, seq: number) {
  return `${prefix.toUpperCase()}-${String(seq).padStart(4, "0")}`;
}

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const originError = requireSameOrigin(req);
    if (originError) return originError;

    const { slug } = await params;
    const body = await parseJson(req, submitSchema);
    assertNoOperators(body.answers);

    await connectDB();
    const form = await FormModel.findOne({ slug }).lean();
    if (!form) throw new ApiError(404, "FORM_NOT_FOUND", "This form does not exist.");

    const ip = clientIp(req.headers);
    const ipHash = hashIp(ip);

    const limited = await hitRateLimit(`submit:${String(form._id)}:${ipHash}`, 8, 10 * 60 * 1000);
    if (!limited.allowed) {
      return NextResponse.json(
        { ok: false, error: { code: "RATE_LIMITED", message: "Too many submissions. Please try again in a few minutes." } },
        { status: 429, headers: rateLimitHeaders(limited) },
      );
    }

    if (form.status !== "published") {
      throw new ApiError(409, "FORM_CLOSED", "This form is not accepting responses right now.");
    }

    const now = Date.now();
    const settings = form.settings;
    if (settings.openAt && new Date(settings.openAt).getTime() > now) {
      throw new ApiError(409, "FORM_NOT_OPEN", "This form has not opened yet.");
    }
    if (settings.closeAt && new Date(settings.closeAt).getTime() < now) {
      throw new ApiError(409, "FORM_CLOSED", "This form closed on " + new Date(settings.closeAt).toLocaleString() + ".");
    }

    if (body.website.trim().length > 0) {
      throw new ApiError(400, "SUBMISSION_REJECTED", "This submission could not be processed.");
    }
    if (body.elapsedMs > 0 && body.elapsedMs < 1800) {
      throw new ApiError(400, "SUBMISSION_TOO_FAST", "That was very quick — please review your answers and submit again.");
    }

    const fields = (form.fields ?? []) as FormField[];
    const validation = validateAnswers(fields, body.answers, {
      enforceServerFileChecks: true,
      requireConsent: Boolean(settings.requireConsent),
      consent: body.consent,
    });
    if (!validation.ok) {
      return fail(422, "VALIDATION_ERROR", "Please correct the highlighted fields.", validation.errors);
    }

    if (settings.maxSubmissions) {
      const count = await SubmissionModel.countDocuments({ formId: form._id });
      if (count >= settings.maxSubmissions) {
        throw new ApiError(409, "LIMIT_REACHED", "This form has reached its response limit.");
      }
    }

    const uniqueFields = (settings.uniqueFields ?? []).filter(Boolean);
    if (uniqueFields.length > 0) {
      const checks = uniqueFields
        .map((id) => {
          const value = validation.cleaned[id];
          if (value === undefined || value === null || value === "") return null;
          return { [`answers.${id}`]: value };
        })
        .filter(Boolean) as Record<string, unknown>[];
      if (checks.length > 0) {
        const duplicate = await SubmissionModel.findOne({ formId: form._id, $or: checks }).lean();
        if (duplicate) {
          const details: Record<string, string> = {};
          for (const id of uniqueFields) {
            details[id] = "This value has already been used for this form.";
          }
          return fail(409, "DUPLICATE_VALUE", "A response with these details already exists.", details);
        }
      }
    }

    const counter = await CounterModel.findOneAndUpdate(
      { formId: form._id },
      { $inc: { seq: 1 } },
      { upsert: true, returnDocument: "after" },
    ).lean();
    const seq = counter?.seq ?? 1;
    const reference = refNo(settings.refPrefix || "VF", seq);

    const submission = await SubmissionModel.create({
      formId: form._id,
      eventId: form.eventId,
      refNo: reference,
      answers: validation.cleaned,
      files: collectFiles(fields, validation.cleaned),
      status: "new",
      note: "",
      ipHash,
      userAgentFamily: userAgentFamily(req.headers.get("user-agent")),
      consent: Boolean(body.consent),
    });

    await FormEventModel.create({
      formId: form._id,
      type: "submit",
      sessionId: body.sessionId.slice(0, 80),
      createdAt: new Date(),
    });

    await logAudit("submission.created", `${form.slug}:${reference}`, { form: String(form._id) });
    clearStatsCache();

    return ok(
      {
        id: String(submission._id),
        refNo: reference,
        receiptToken: settings.allowReceipt ? createReceiptToken(String(submission._id)) : null,
        allowReceipt: Boolean(settings.allowReceipt),
        allowAnother: Boolean(settings.allowAnother),
        successMessage: settings.successMessage,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return handleRouteError(error);
  }
}
