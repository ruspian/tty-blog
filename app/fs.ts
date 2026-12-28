"use server";
import { db } from "@/lib/db";
import { PATH, base, parent } from "@/lib/path";
import { isAdmin, type Result } from "./admin";
import { gameCatalog } from "@/lib/game/server";

const no = (error: string): Result => ({ ok: false, error });
const RESERVED = /^(projects|tags|misteri)(\/|$)/;
const valid = (p: string) => p.length <= 80 && PATH.test(p) && !RESERVED.test(p);
const isDir = async (p: string) => p === "" || !!(await db.folder.findUnique({ where: { path: p } }));
const taken = async (p: string) => !!(await db.post.findUnique({ where: { slug: p } })) || !!(await db.project.findUnique({ where: { slug: p } }));
/** Disaring di JS: startsWith milik Prisma menganggap "_" sebagai wildcard. */
const slugs = async (prefix: string) => {
  const inside = (s: string) => s.startsWith(prefix);
  const [posts, projects, folders] = await Promise.all([
    db.post.findMany({ select: { slug: true } }),
    db.project.findMany({ select: { slug: true } }),
    db.folder.findMany({ select: { path: true } }),
  ]);
  return { posts: posts.filter((x) => inside(x.slug)), projects: projects.filter((x) => inside(x.slug)), folders: folders.filter((x) => inside(x.path)) };
};

/** Tamu hanya melihat folder yang berisi tulisan terbit atau proyek. */
export async function listFolders(): Promise<string[]> {
  const folders = (await db.folder.findMany({ orderBy: { path: "asc" } })).map((f) => f.path);
  const game = (await gameCatalog()).folders;
  if (await isAdmin()) return [...new Set([...folders, ...game])];
  const [posts, projects] = await Promise.all([db.post.findMany({ where: { draft: false }, select: { slug: true } }), db.project.findMany({ select: { slug: true } })]);
  const visible = [...posts, ...projects].map((x) => x.slug);
  return [...new Set([...folders.filter((f) => visible.some((s) => s.startsWith(`${f}/`))), ...game])];
}

export async function mkdir(path: string, parents = false): Promise<Result> {
  if (!(await isAdmin())) return no("akses ditolak");
  if (!valid(path) || path.endsWith(".md")) return no("mkdir: nama folder tidak valid");
  if (parents) {
    const parts = path.split("/");
    for (let i = 1; i <= parts.length; i++) {
      const p = parts.slice(0, i).join("/");
      if (await taken(p)) return no(`mkdir: ${p} adalah berkas`);
      await db.folder.upsert({ where: { path: p }, update: {}, create: { path: p } });
    }
    return { ok: true };
  }
  if (!(await isDir(parent(path)))) return no("mkdir: folder induk tidak ada");
  if ((await isDir(path)) || (await taken(path))) return no("mkdir: sudah ada");
  await db.folder.create({ data: { path } });
  return { ok: true };
}

/** Pindah atau salin folder beserta isinya. Salinan artikel menjadi draf. */
async function moveDir(from: string, to: string, copy: boolean): Promise<Result> {
  const dest = (await isDir(to)) ? [to, base(from)].filter(Boolean).join("/") : to;
  if (!valid(dest) || dest === from || dest.startsWith(`${from}/`)) return no("mv: tujuan tidak valid");
  if (!(await isDir(parent(dest))) || (await isDir(dest)) || (await taken(dest))) return no("mv: tujuan sudah ada atau folder induknya tidak ada");
  const inside = await slugs(`${from}/`);
  const rename = (s: string) => dest + s.slice(from.length);
  const all = [...inside.posts.map((x) => x.slug), ...inside.projects.map((x) => x.slug), ...inside.folders.map((x) => x.path)];
  if (all.some((s) => rename(s).length > 80)) return no("mv: path hasil terlalu panjang");
  if (copy) {
    const tags = (list: { id: string }[]) => ({ connect: list.map((t) => ({ id: t.id })) });
    const posts = await db.post.findMany({ where: { slug: { in: inside.posts.map((x) => x.slug) } }, include: { tags: true } });
    const projects = await db.project.findMany({ where: { slug: { in: inside.projects.map((x) => x.slug) } }, include: { tags: true } });
    await db.$transaction([
      db.folder.create({ data: { path: dest } }),
      ...inside.folders.map((x) => db.folder.create({ data: { path: rename(x.path) } })),
      ...posts.map((p) => db.post.create({ data: { slug: rename(p.slug), title: p.title, content: p.content, draft: true, tags: tags(p.tags) } })),
      ...projects.map((p) => db.project.create({ data: { slug: rename(p.slug), name: p.name, description: p.description, url: p.url, tags: tags(p.tags) } })),
    ]);
    return { ok: true };
  }
  await db.$transaction([
    ...inside.posts.map((x) => db.post.update({ where: { slug: x.slug }, data: { slug: rename(x.slug) } })),
    ...inside.projects.map((x) => db.project.update({ where: { slug: x.slug }, data: { slug: rename(x.slug) } })),
    ...inside.folders.map((x) => db.folder.update({ where: { path: x.path }, data: { path: rename(x.path) } })),
    db.folder.update({ where: { path: from }, data: { path: dest } }),
  ]);
  return { ok: true };
}

export async function transfer(from: string, to: string, copy: boolean): Promise<Result> {
  if (!(await isAdmin())) return no("akses ditolak");
  if (from && (await isDir(from))) return moveDir(from, to, copy);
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
  if (!p) return no("berkas tidak ditemukan");
  if (copy) await db.project.create({ data: { slug: dest, name: p.name, description: p.description, url: p.url, tags: { connect: p.tags.map((t) => ({ id: t.id })) } } });
  else await db.project.update({ where: { slug: from }, data: { slug: dest } });
  return { ok: true };
}

export async function removeDir(path: string, onlyEmpty = false): Promise<Result> {
  if (!(await isAdmin())) return no("akses ditolak");
  if (!path || !(await isDir(path))) return no("folder tidak ditemukan");
  const inside = await slugs(`${path}/`);
  if (onlyEmpty && inside.posts.length + inside.projects.length + inside.folders.length) return no("rmdir: folder tidak kosong");
  await db.$transaction([
    db.post.deleteMany({ where: { slug: { in: inside.posts.map((x) => x.slug) } } }),
    db.project.deleteMany({ where: { slug: { in: inside.projects.map((x) => x.slug) } } }),
    db.folder.deleteMany({ where: { path: { in: [path, ...inside.folders.map((x) => x.path)] } } }),
  ]);
  return { ok: true };
}
