import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { SITE } from "@/lib/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const slug = (url.searchParams.get("slug") ?? "").trim();
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) {
    return NextResponse.json({ ok: false, error: { code: "INVALID_SLUG", message: "Invalid form slug." } }, { status: 400 });
  }
  const target = `${SITE.canonicalUrl}/f/${slug}`;
  const buffer = await QRCode.toBuffer(target, {
    type: "png",
    width: 720,
    margin: 2,
    errorCorrectionLevel: "M",
    color: { dark: "#0F5C5A", light: "#FFFFFF" },
  });
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=86400, immutable",
      "Content-Disposition": `inline; filename="qr-${slug}.png"`,
    },
  });
}
