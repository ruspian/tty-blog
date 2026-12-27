"use server";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/db";
import { PATH, parent } from "@/lib/path";
import { allow, clientIp, forget } from "@/lib/server";

export type Result = { ok: true } | { ok: false; error: string };
const TTL = 8 * 3600 * 1000;
const COOKIE = "tty_admin";
const secret = () => { const s = process.env.ADMIN_PASSWORD; return s && s.length >= 12 ? s : null; };
/** Hash terikat pada password, jadi mengganti password mematikan semua sesi. */
const hash = (v: string, key: string) => createHmac("sha256", key).update(v).digest("hex");

export async function isAdmin(): Promise<boolean> {
  const key = secret();
  const token = (await cookies()).get(COOKIE)?.value;
  if (!key || !token) return false;
  const session = await db.session.findUnique({ where: { id: hash(token, key) } });
  return !!session && session.expiresAt.getTime() > Date.now();
}

export async function login(input: string): Promise<Result> {
  const password = z.string().max(200).safeParse(input);
  const key = secret();
  const bucket = `login:${await clientIp()}`;
  if (!(await allow(bucket, 5, 600_000))) return { ok: false, error: "terlalu banyak percobaan, tunggu 10 menit" };
  if (!key || !password.success || !timingSafeEqual(Buffer.from(hash(password.data, key)), Buffer.from(hash(key, key)))) return { ok: false, error: "akses ditolak" };
  await forget(bucket);
  const token = randomBytes(32).toString("hex");
  await db.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  await db.session.create({ data: { id: hash(token, key), expiresAt: new Date(Date.now() + TTL) } });
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", maxAge: TTL / 1000 });
  return { ok: true };
}

export async function logout(): Promise<void> {
  const jar = await cookies();
  const key = secret();
  const token = jar.get(COOKIE)?.value;
  if (key && token) await db.session.deleteMany({ where: { id: hash(token, key) } });
  jar.delete(COOKIE);
}

const entry = z.object({
  slug: z.string().regex(PATH).max(80),
  title: z.string().trim().min(1).max(120),
  tags: z.array(z.string().regex(/^[a-z0-9-]{1,30}$/)).max(8),
  body: z.string().trim().min(1).max(50_000),
});

export async function save(input: unknown): Promise<Result> {
  if (!(await isAdmin())) return { ok: false, error: "akses ditolak" };
  const parsed = entry.safeParse(input);
  if (!parsed.success) return { ok: false, error: `input tidak valid: ${parsed.error.issues.map((i) => i.path.join(".")).join(", ")}` };
  const { slug, title, tags, body } = parsed.data;
  const dir = parent(slug);
  if (dir && !(await db.folder.findUnique({ where: { path: dir } }))) return { ok: false, error: `folder ${dir} belum ada (mkdir ${dir})` };
  if (await db.folder.findUnique({ where: { path: slug } })) return { ok: false, error: `${slug} adalah folder` };
  const link = tags.map((name) => ({ where: { name }, create: { name } }));
  if (slug.endsWith(".md")) {
    const data = { title, content: body };
    await db.post.upsert({ where: { slug }, create: { slug, draft: true, ...data, tags: { connectOrCreate: link } }, update: { ...data, tags: { set: [], connectOrCreate: link } } });
  } else {
    const [first = "", ...rest] = body.split("\n");
    const url = z.string().url().startsWith("https://").safeParse(first);
    const data = { name: title, description: url.success ? rest.join("\n") : body, url: url.success ? url.data : null };
    await db.project.upsert({ where: { slug }, create: { slug, ...data, tags: { connectOrCreate: link } }, update: { ...data, tags: { set: [], connectOrCreate: link } } });
  }
  return { ok: true };
}

export async function remove(slug: string): Promise<Result> {
  if (!(await isAdmin())) return { ok: false, error: "akses ditolak" };
  const where = { slug: z.string().max(80).parse(slug) };
  const [a, b] = await db.$transaction([db.post.deleteMany({ where }), db.project.deleteMany({ where })]);
  return a.count + b.count ? { ok: true } : { ok: false, error: "berkas tidak ditemukan" };
}

export async function setDraft(slug: string, draft: boolean): Promise<Result> {
  if (!(await isAdmin())) return { ok: false, error: "akses ditolak" };
  const r = await db.post.updateMany({ where: { slug: z.string().max(80).parse(slug) }, data: { draft } });
  return r.count ? { ok: true } : { ok: false, error: "artikel tidak ditemukan" };
}

export async function inbox(): Promise<string[] | null> {
  if (!(await isAdmin())) return null;
  const rows = await db.message.findMany({ orderBy: { createdAt: "desc" }, take: 50 });
  return rows.map((m) => `[${m.createdAt.toISOString().slice(0, 10)}] ${m.email} : ${m.subject}\n${m.body}`);
}
