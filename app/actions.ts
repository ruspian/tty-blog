"use server";
import { z } from "zod";
import { db } from "@/lib/db";
import { isAdmin, type Result } from "./admin";
import { PATH } from "@/lib/path";
import { allow, clientIp } from "@/lib/server";
import { quizzesOf, stripQuiz } from "@/lib/game/kuis";
import { CHAMPION, gameCatalog, gameFiles, levels } from "@/lib/game/server";
import { formatDate, readingTime } from "@/lib/profile";
import type { Item } from "@/lib/shell/vfs";

export type Doc = { slug: string; meta: string; body: string; post: boolean; public: boolean; raw?: boolean; quiz?: boolean };
export type Hit = { slug: string; title: string; snippet: string };
export type Note = { id: string; name: string; body: string; date: string; on: string | null };

const slugSchema = z.string().regex(PATH).max(80);
const mailSchema = z.object({
  email: z.string().email().max(120),
  subject: z.string().trim().min(1).max(120),
  body: z.string().trim().min(1).max(4000),
});
const noteSchema = z.object({
  slug: slugSchema.nullable(),
  name: z.string().trim().min(1).max(40),
  body: z.string().trim().min(1).max(1000).refine((b) => !b.startsWith(CHAMPION)),
});
const invalid = (error: z.ZodError): Result => ({ ok: false, error: `input tidak valid: ${error.issues.map((i) => i.path.join(".")).join(", ")}` });

export async function getCatalog(): Promise<Item[]> {
  const admin = await isAdmin();
  const tags = { select: { name: true } };
  const [posts, projects] = await Promise.all([
    db.post.findMany({ where: admin ? {} : { draft: false }, select: { slug: true, title: true, content: true, draft: true, createdAt: true, tags }, orderBy: { createdAt: "desc" } }),
    db.project.findMany({ select: { slug: true, name: true, description: true, tags }, orderBy: { name: "asc" } }),
  ]);
  return [
    ...(await gameCatalog()).items,
    ...posts.map((p): Item => ({ kind: "post", slug: p.slug, title: p.title, tags: p.tags.map((t) => t.name), draft: p.draft, date: p.createdAt.toISOString(), size: Buffer.byteLength(p.content) })),
    ...projects.map((p): Item => ({ kind: "project", slug: p.slug, title: p.name, tags: p.tags.map((t) => t.name), draft: false, date: null, size: Buffer.byteLength(p.description) })),
  ];
}

/** count = true hanya saat artikel benar-benar dibaca (glow/less). */
export async function readDoc(input: string, count = false): Promise<Doc | null> {
  // Berkas teka-teki ada di memori server, hanya yang sudah terbuka untuk pengunjung ini.
  const secret = typeof input === "string" ? (await gameFiles()).get(input) : undefined;
  if (secret !== undefined) return { slug: input, meta: "", body: secret, post: false, public: false, raw: true };
  const parsed = slugSchema.safeParse(input);
  if (!parsed.success) return null;
  const slug = parsed.data;
  const post = await db.post.findUnique({ where: { slug } });
  if (post) {
    const admin = await isAdmin();
    if (post.draft && !admin) return null;
    const counted = count === true && !admin;
    if (counted) await db.post.update({ where: { slug }, data: { views: { increment: 1 } } });
    const meta = `${formatDate(post.createdAt)} · ${readingTime(post.content)} menit baca · ${post.views + Number(counted)} dibaca${post.draft ? " · DRAF" : ""}`;
    const quiz = !post.draft && !!levels() && quizzesOf(slug, post.content).length > 0;
    return { slug, meta, body: stripQuiz(post.content), post: true, public: !post.draft, quiz };
  }
  const p = await db.project.findUnique({ where: { slug } });
  return p ? { slug, meta: "", body: `# ${p.name}\n\n${p.description}${p.url ? `\n\n${p.url}` : ""}`, post: false, public: true } : null;
}

export async function search(input: string): Promise<Hit[]> {
  const q = z.string().trim().min(1).max(60).safeParse(input);
  if (!q.success) return [];
  const has = { contains: q.data, mode: "insensitive" as const };
  const admin = await isAdmin();
  const [posts, projects] = await Promise.all([
    db.post.findMany({ where: { ...(admin ? {} : { draft: false }), OR: [{ slug: has }, { title: has }, { content: has }] }, select: { slug: true, title: true, content: true }, orderBy: { createdAt: "desc" }, take: 20 }),
    db.project.findMany({ where: { OR: [{ slug: has }, { name: has }, { description: has }] }, select: { slug: true, name: true, description: true }, take: 20 }),
  ]);
  const snippet = (text: string) => {
    const flat = text.replace(/\s+/g, " ");
    const at = Math.max(0, flat.toLowerCase().indexOf(q.data.toLowerCase()) - 40);
    return `${at ? "…" : ""}${flat.slice(at, at + 120)}${flat.length > at + 120 ? "…" : ""}`;
  };
  return [
    ...posts.map((p) => ({ slug: p.slug, title: p.title, snippet: snippet(stripQuiz(p.content)) })),
    ...projects.map((p) => ({ slug: p.slug, title: p.name, snippet: snippet(p.description) })),
  ];
}

export async function sendMail(input: unknown): Promise<Result> {
  const parsed = mailSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  if (!(await allow(`mail:${await clientIp()}`, 3, 3_600_000)) || !(await allow("mail:semua", 200, 3_600_000))) return { ok: false, error: "batas pengiriman tercapai, coba lagi dalam satu jam" };
  await db.message.create({ data: parsed.data });
  return { ok: true };
}

/** slug null = buku tamu. Semua kiriman menunggu persetujuan admin. */
export async function addNote(input: unknown): Promise<Result> {
  const parsed = noteSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { slug, name, body } = parsed.data;
  const post = slug === null ? null : await db.post.findFirst({ where: { slug, draft: false }, select: { id: true } });
  if (slug !== null && !post) return { ok: false, error: "artikel tidak ditemukan" };
  if (!(await allow(`note:${await clientIp()}`, 3, 600_000)) || !(await allow("note:semua", 100, 3_600_000))) return { ok: false, error: "terlalu banyak kiriman, coba lagi nanti" };
  await db.comment.create({ data: { name, body, postId: post?.id } });
  return { ok: true };
}

export async function listNotes(slug: string | null): Promise<Note[]> {
  const where = slug === null ? { postId: null, NOT: { body: { startsWith: CHAMPION } } } : { post: { slug: slugSchema.parse(slug), draft: false } };
  const rows = await db.comment.findMany({ where: { ...where, approved: true }, orderBy: { createdAt: "desc" }, take: 50 });
  return rows.map((c) => ({ id: c.id, name: c.name, body: c.body, date: formatDate(c.createdAt, "medium"), on: slug }));
}

export async function pendingNotes(): Promise<Note[] | null> {
  if (!(await isAdmin())) return null;
  const rows = await db.comment.findMany({ where: { approved: false }, include: { post: { select: { slug: true } } }, orderBy: { createdAt: "asc" }, take: 50 });
  return rows.map((c) => ({ id: c.id, name: c.name, body: c.body, date: formatDate(c.createdAt, "medium"), on: c.post?.slug ?? null }));
}

export async function moderate(id: string, approve: boolean): Promise<Result> {
  if (!(await isAdmin())) return { ok: false, error: "akses ditolak" };
  const where = { id: z.string().max(40).parse(id) };
  const r = approve ? await db.comment.updateMany({ where, data: { approved: true } }) : await db.comment.deleteMany({ where });
  return r.count ? { ok: true } : { ok: false, error: "komentar tidak ditemukan" };
}
