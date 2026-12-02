import { z } from "zod";
import { connectDB } from "@/lib/db";
import { FormModel, FormEventModel } from "@/models";
import { ApiError, handleRouteError, ok, parseJson, requireSameOrigin } from "@/lib/api";
import { hitRateLimit } from "@/lib/rate-limit";
import { clientIp, hashIp } from "@/lib/tokens";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  type: z.enum(["view", "start"]),
  sessionId: z.string().min(1).max(80),
});

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const originError = requireSameOrigin(req);
    if (originError) return originError;

    const { slug } = await params;
    const body = await parseJson(req, bodySchema);
    await connectDB();

    const limited = await hitRateLimit(`funnel:${hashIp(clientIp(req.headers))}`, 120, 60 * 1000);
    if (!limited.allowed) throw new ApiError(429, "RATE_LIMITED", "Too many requests.");

    const form = await FormModel.findOne({ slug }).select("_id").lean();
    if (!form) throw new ApiError(404, "FORM_NOT_FOUND", "This form does not exist.");

    await FormEventModel.create({
      formId: form._id,
      type: body.type,
      sessionId: body.sessionId.slice(0, 80),
      createdAt: new Date(),
    });

    return ok({ recorded: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleRouteError(error);
  }
}
