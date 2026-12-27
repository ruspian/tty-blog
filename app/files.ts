"use server";
import { db } from "@/lib/db";
import { save, isAdmin, type Result } from "./admin";
import { PATH } from "@/lib/path";

export type Opened = { ok: true; text: string } | { ok: false; error: string };
const valid = (s: string) => PATH.test(s) && s.length <= 80;
const format = (title: string, tags: { name: string }[], body: string) => `title: ${title}\ntags: ${tags.map((t) => t.name).join(" ")}\n---\n${body}`;

export async function openFile(slug: string): Promise<Opened> {
  if (!(await isAdmin())) return { ok: false, error: "akses ditolak, login dulu" };
  if (!valid(slug)) return { ok: false, error: "nama file tidak valid" };
  if (slug.endsWith(".md")) {
    const p = await db.post.findUnique({ where: { slug }, include: { tags: true } });
    return { ok: true, text: format(p?.title ?? slug, p?.tags ?? [], p?.content ?? "") };
  }
  const p = await db.project.findUnique({ where: { slug }, include: { tags: true } });
  return { ok: true, text: format(p?.name ?? slug, p?.tags ?? [], p ? [p.url, p.description].filter(Boolean).join("\n") : "") };
}

export async function saveFile(slug: string, text: string): Promise<Result> {
  const m = /^title:(.*)\ntags:(.*)\n---\n?([\s\S]*)$/.exec(text.replace(/\r/g, ""));
  if (!m) return { ok: false, error: "format kepala file: title, tags, lalu ---" };
  const [, title = "", tags = "", body = ""] = m;
  return save({ slug, title, tags: tags.toLowerCase().split(/\s+/).filter(Boolean), body });
}

export async function touch(slug: string): Promise<Result> {
  if (!(await isAdmin())) return { ok: false, error: "akses ditolak, login dulu" };
  if (!valid(slug)) return { ok: false, error: "nama file tidak valid" };
  if (slug.endsWith(".md")) await db.post.upsert({ where: { slug }, update: {}, create: { slug, title: slug, content: "", draft: true } });
  else await db.project.upsert({ where: { slug }, update: {}, create: { slug, name: slug, description: "" } });
  return { ok: true };
}
