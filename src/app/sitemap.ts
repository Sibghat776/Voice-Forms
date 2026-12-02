import type { MetadataRoute } from "next";
import { connectDB } from "@/lib/db";
import { FormModel } from "@/models";
import { SITE } from "@/lib/config";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [
    { url: SITE.canonicalUrl, lastModified: new Date(), changeFrequency: "weekly", priority: 1 },
  ];
  try {
    await connectDB();
    const forms = await FormModel.find({ status: "published" }).select("slug updatedAt").limit(500).lean();
    for (const form of forms) {
      entries.push({
        url: `${SITE.canonicalUrl}/f/${form.slug}`,
        lastModified: new Date(form.updatedAt),
        changeFrequency: "monthly",
        priority: 0.8,
      });
    }
  } catch {
    // A sitemap must never break the build or the site.
  }
  return entries;
}
