"use server";
import { z } from "zod";
import { db } from "@/lib/db";
import { isAdmin, type Result } from "./admin";

export async function setDraft(slug: string, draft: boolean): Promise<Result> {
  if (!(await isAdmin())) return { ok: false, error: "akses ditolak" };
  const r = await db.post.updateMany({ where: { slug: z.string().max(80).parse(slug) }, data: { draft } });
  return r.count ? { ok: true } : { ok: false, error: "artikel tidak ditemukan" };
}

export async function inbox(): Promise<string[] | null> {
  if (!(await isAdmin())) return null;
  const rows = await db.message.findMany({ orderBy: { createdAt: "desc" }, take: 20 });
  return rows.map((m) => `[${m.createdAt.toISOString().slice(0, 10)}] ${m.email} : ${m.subject}\n${m.body}`);
}

export async function grep(input: string): Promise<string[]> {
  const q = z.string().trim().min(1).max(60).safeParse(input);
  if (!q.success) return [];
  const has = { contains: q.data, mode: "insensitive" as const };
  const admin = await isAdmin();
  const [posts, projects] = await Promise.all([
    db.post.findMany({ where: { ...(admin ? {} : { draft: false }), OR: [{ slug: has }, { title: has }, { content: has }] }, select: { slug: true } }),
    db.project.findMany({ where: { OR: [{ slug: has }, { name: has }, { description: has }] }, select: { slug: true } }),
  ]);
  return [...posts, ...projects].map((x) => x.slug);
}
