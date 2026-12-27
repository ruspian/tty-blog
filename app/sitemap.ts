import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { SITE } from "@/lib/profile";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = SITE.url;
  const posts = await db.post.findMany({ where: { draft: false }, select: { slug: true, createdAt: true } });
  return [{ url: base }, ...posts.map((p) => ({ url: `${base}/p/${p.slug}`, lastModified: p.createdAt }))];
}
