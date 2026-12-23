import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.SITE_URL ?? "http://localhost:3000";
  const posts = await db.post.findMany({ where: { draft: false }, select: { slug: true } });
  return [{ url: base }, ...posts.map((p) => ({ url: `${base}/p/${p.slug}` }))];
}
