import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { EventModel, FormModel, SubmissionModel } from "@/models";
import { handleRouteError, logAudit, requireAdmin } from "@/lib/api";
import { attachmentHeaders } from "@/lib/export-server";
import { backupJson } from "@/lib/exports";
import { pdfFileName } from "@/lib/pdf/generate";
import { SITE } from "@/lib/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  try {
    const denied = await requireAdmin(req);
    if (denied) return denied;
    await connectDB();

    const [events, forms, submissions] = await Promise.all([
      EventModel.find().sort({ createdAt: 1 }).limit(2000).lean(),
      FormModel.find().sort({ createdAt: 1 }).limit(2000).lean(),
      SubmissionModel.find()
        .sort({ createdAt: 1 })
        .limit(5000)
        .select("refNo formId eventId answers files status note userAgentFamily consent createdAt updatedAt")
        .lean(),
    ]);

    const payload = backupJson({
      exportedAt: new Date().toISOString(),
      platform: SITE.name,
      canonicalUrl: SITE.canonicalUrl,
      counts: { events: events.length, forms: forms.length, submissions: submissions.length },
      events,
      forms,
      submissions,
    });

    await logAudit("export.json_backup", "all", {
      events: events.length,
      forms: forms.length,
      submissions: submissions.length,
    });

    return new NextResponse(payload, {
      headers: attachmentHeaders(
        pdfFileName("voice-forms-backup", new Date()).replace(/\.pdf$/, ".json"),
        "application/json; charset=utf-8",
      ),
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
