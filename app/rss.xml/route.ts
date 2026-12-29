import { db } from "@/lib/db";
import { stripQuiz } from "@/lib/game/kuis";
import { PROFILE, SITE } from "@/lib/profile";

export const dynamic = "force-dynamic";

const xml = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[c] ?? c);

export async function GET(): Promise<Response> {
  const posts = await db.post.findMany({ where: { draft: false }, orderBy: { createdAt: "desc" }, take: 30 });
  const items = posts.map((p) => {
    const url = xml(`${SITE.url}/p/${p.slug}`);
    return `<item><title>${xml(p.title)}</title><link>${url}</link><guid>${url}</guid><pubDate>${p.createdAt.toUTCString()}</pubDate><description>${xml(stripQuiz(p.content).slice(0, 500))}</description></item>`;
  });
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>${xml(`${PROFILE.user}@${PROFILE.host}`)}</title><link>${xml(SITE.url)}</link><description>${xml(PROFILE.bio)}</description><language>id</language>${items.join("")}</channel></rss>`;
  return new Response(body, { headers: { "content-type": "application/rss+xml; charset=utf-8" } });
}
