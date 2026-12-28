"use server";
import { db } from "@/lib/db";
import { save, isAdmin, type Result } from "./admin";
import { PATH, parent } from "@/lib/path";

export type Opened = { ok: true; text: string } | { ok: false; error: string };
const valid = (s: string) => PATH.test(s) && s.length <= 80 && !/^(projects|tags|misteri)(\/|$)/.test(s);
const format = (title: string, tags: { name: string }[], body: string) => `title: ${title}\ntags: ${tags.map((t) => t.name).join(" ")}\n---\n${body}`;
const missingDir = async (slug: string) => !!parent(slug) && !(await db.folder.findUnique({ where: { path: parent(slug) } }));
const isFolder = async (slug: string) => !!(await db.folder.findUnique({ where: { path: slug } }));

export async function openFile(slug: string): Promise<Opened> {
  if (!(await isAdmin())) return { ok: false, error: "akses ditolak, login dulu" };
  if (!valid(slug)) return { ok: false, error: "nama file tidak valid" };
  if (await isFolder(slug)) return { ok: false, error: `${slug}: adalah folder` };
  if (await missingDir(slug)) return { ok: false, error: `folder ${parent(slug)} belum ada (mkdir ${parent(slug)})` };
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

/** Dipakai redirect: echo teks > file.md dan >> file.md */
export async function writeFile(slug: string, text: string, append: boolean): Promise<Result> {
  const current = await openFile(slug);
  if (!current.ok) return current;
  const at = current.text.indexOf("\n---\n") + 5;
  const head = current.text.slice(0, at);
  const body = current.text.slice(at);
  return saveFile(slug, head + (append && body ? `${body}\n${text}` : text));
}

export async function touch(slug: string): Promise<Result> {
  if (!(await isAdmin())) return { ok: false, error: "akses ditolak, login dulu" };
  if (!valid(slug)) return { ok: false, error: "nama file tidak valid" };
  if (await isFolder(slug)) return { ok: true };
  if (await missingDir(slug)) return { ok: false, error: `folder ${parent(slug)} belum ada` };
  if (slug.endsWith(".md")) await db.post.upsert({ where: { slug }, update: {}, create: { slug, title: slug, content: "", draft: true } });
  else await db.project.upsert({ where: { slug }, update: {}, create: { slug, name: slug, description: "" } });
  return { ok: true };
}
