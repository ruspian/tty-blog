"use server";
import { z } from "zod";
import { db } from "@/lib/db";
import { isAdmin } from "./admin";
import { PATH } from "@/lib/path";

export type Item = { kind: "post" | "project"; slug: string; title: string; tags: string[] };
export type Doc = { slug: string; markdown: string };

const slugSchema = z.string().regex(PATH).max(80);
const mailSchema = z.object({
  email: z.string().email().max(120),
  subject: z.string().trim().min(1).max(120),
  body: z.string().trim().min(1).max(4000),
});

export async function getCatalog(): Promise<Item[]> {
  const [posts, projects] = await Promise.all([
    db.post.findMany({ where: (await isAdmin()) ? {} : { draft: false }, include: { tags: true }, orderBy: { createdAt: "desc" } }),
    db.project.findMany({ include: { tags: true }, orderBy: { name: "asc" } }),
  ]);
  return [
    ...posts.map((p): Item => ({ kind: "post", slug: p.slug, title: p.title, tags: p.tags.map((t) => t.name) })),
    ...projects.map((p): Item => ({ kind: "project", slug: p.slug, title: p.name, tags: p.tags.map((t) => t.name) })),
  ];
}

export async function readDoc(input: string): Promise<Doc | null> {
  const parsed = slugSchema.safeParse(input);
  if (!parsed.success) return null;
  const slug = parsed.data;
  const post = await db.post.findUnique({ where: { slug } });
  if (post) {
    const admin = await isAdmin();
    if (post.draft && !admin) return null;
    if (!admin) await db.post.update({ where: { slug }, data: { views: { increment: 1 } } });
    const date = post.createdAt.toLocaleDateString("id-ID", { dateStyle: "long" });
    const minutes = Math.max(1, Math.ceil(post.content.split(/\s+/).length / 200));
    return { slug, markdown: `> ${date} · ${minutes} menit baca · ${post.views} dibaca${post.draft ? " · DRAF" : ""}\n\n${post.content}` };
  }
  const p = await db.project.findUnique({ where: { slug } });
  return p ? { slug, markdown: `# ${p.name}\n\n${p.description}${p.url ? `\n\n${p.url}` : ""}` } : null;
}

export async function sendMail(input: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = mailSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: `input tidak valid: ${parsed.error.issues.map((i) => i.path.join(".")).join(", ")}` };
  const since = new Date(Date.now() - 3_600_000);
  const [mine, all] = await Promise.all([
    db.message.count({ where: { email: parsed.data.email, createdAt: { gte: since } } }),
    db.message.count({ where: { createdAt: { gte: since } } }),
  ]);
  if (mine >= 3 || all >= 30) return { ok: false, error: "batas pengiriman tercapai, coba lagi dalam satu jam" };
  await db.message.create({ data: parsed.data });
  return { ok: true };
}
