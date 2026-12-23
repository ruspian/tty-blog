"use server";
import { db } from "@/lib/db";
import { PATH, base, parent } from "@/lib/path";
import { isAdmin, type Result } from "./admin";

const no = (error: string): Result => ({ ok: false, error });
const valid = (p: string) => p.length <= 80 && PATH.test(p);
const isDir = async (p: string) => p === "" || !!(await db.folder.findUnique({ where: { path: p } }));
const taken = async (p: string) => !!(await db.post.findUnique({ where: { slug: p } })) || !!(await db.project.findUnique({ where: { slug: p } }));

export async function listFolders(): Promise<string[]> {
  return (await db.folder.findMany({ orderBy: { path: "asc" } })).map((f) => f.path);
}

export async function mkdir(path: string): Promise<Result> {
  if (!(await isAdmin())) return no("akses ditolak");
  if (!valid(path) || path.endsWith(".md") || path === "projects") return no("mkdir: nama folder tidak valid");
  if (!(await isDir(parent(path)))) return no("mkdir: folder induk tidak ada");
  if ((await isDir(path)) || (await taken(path))) return no("mkdir: sudah ada");
  await db.folder.create({ data: { path } });
  return { ok: true };
}

export async function transfer(from: string, to: string, copy: boolean): Promise<Result> {
  if (!(await isAdmin())) return no("akses ditolak");
  const dest = (await isDir(to)) ? [to, base(from)].filter(Boolean).join("/") : to;
  if (!valid(dest) || dest.endsWith(".md") !== from.endsWith(".md")) return no("tujuan tidak valid (artikel harus tetap .md)");
  if (!(await isDir(parent(dest)))) return no("folder tujuan tidak ada");
  if (await taken(dest)) return no("tujuan sudah ada");
  const post = await db.post.findUnique({ where: { slug: from }, include: { tags: true } });
  if (post) {
    if (copy) await db.post.create({ data: { slug: dest, title: post.title, content: post.content, draft: true, tags: { connect: post.tags.map((t) => ({ id: t.id })) } } });
    else await db.post.update({ where: { slug: from }, data: { slug: dest } });
    return { ok: true };
  }
  const p = await db.project.findUnique({ where: { slug: from }, include: { tags: true } });
  if (!p) return no("berkas tidak ditemukan (folder belum bisa dipindah)");
  if (copy) await db.project.create({ data: { slug: dest, name: p.name, description: p.description, url: p.url, tags: { connect: p.tags.map((t) => ({ id: t.id })) } } });
  else await db.project.update({ where: { slug: from }, data: { slug: dest } });
  return { ok: true };
}

export async function removeDir(path: string): Promise<Result> {
  if (!(await isAdmin())) return no("akses ditolak");
  if (!path || !(await isDir(path))) return no("folder tidak ditemukan");
  const prefix = `${path}/`;
  const inside = (s: string) => s.startsWith(prefix);
  const posts = (await db.post.findMany({ select: { slug: true } })).map((x) => x.slug).filter(inside);
  const projects = (await db.project.findMany({ select: { slug: true } })).map((x) => x.slug).filter(inside);
  const folders = (await listFolders()).filter((f) => f === path || inside(f));
  await db.$transaction([db.post.deleteMany({ where: { slug: { in: posts } } }), db.project.deleteMany({ where: { slug: { in: projects } } }), db.folder.deleteMany({ where: { path: { in: folders } } })]);
  return { ok: true };
}
