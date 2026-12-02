import { ImageResponse } from "next/og";
import { connectDB } from "@/lib/db";
import { FormModel } from "@/models";
import { SITE } from "@/lib/config";
import type { FormTheme } from "@/lib/form-schema";

export const runtime = "nodejs";
export const alt = "Voice Forms registration";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OgImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  let theme: FormTheme | null = null;
  try {
    await connectDB();
    const form = await FormModel.findOne({ slug }).select("theme title").lean();
    theme = (form?.theme as FormTheme) ?? null;
  } catch {
    theme = null;
  }

  const title = theme?.title || "Voice Forms";
  const subtitle = theme?.subtitle || SITE.organisation;
  const banner = theme?.bannerText || "VOICE OF PRIVATE SCHOOLS ASSOCIATION";

  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #082f2e 0%, #0f5c5a 55%, #0a3f3e 100%)",
          color: "white",
          padding: "64px",
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 24,
            border: "2px solid rgba(217,164,65,0.55)",
            borderRadius: 18,
            display: "flex",
          }}
        />
        <div style={{ display: "flex", alignItems: "center", gap: 18, marginBottom: 26 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${SITE.canonicalUrl}/logo.png`} width={92} height={92} style={{ background: "white", borderRadius: 12, padding: 6 }} alt="" />
          <div style={{ fontSize: 22, letterSpacing: 6, opacity: 0.85, display: "flex" }}>{banner}</div>
        </div>
        <div style={{ fontSize: 74, fontWeight: 700, textAlign: "center", lineHeight: 1.05, display: "flex" }}>{title}</div>
        <div style={{ height: 4, width: 120, background: "#D9A441", margin: "22px 0", display: "flex" }} />
        <div style={{ fontSize: 30, opacity: 0.9, textAlign: "center", display: "flex" }}>{subtitle}</div>
        <div style={{ position: "absolute", bottom: 48, fontSize: 20, letterSpacing: 4, opacity: 0.7, display: "flex" }}>
          {SITE.canonicalUrl.replace("https://", "").toUpperCase()}
        </div>
      </div>
    ),
    { ...size },
  );
}
