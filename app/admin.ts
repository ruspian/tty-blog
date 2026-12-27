"use server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/db";
import { PATH } from "@/lib/path";

export type Result = { ok: true } | { ok: false; error: string };
const TTL = 8 * 3600 * 1000;
const attempts: number[] = [];
const secret = () => { const s = process.env.ADMIN_PASSWORD; return s && s.length >= 12 ? s : null; };
const sign = (v: string, key: string) => createHmac("sha256", key).update(v).digest("hex");
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function isAdmin(): Promise<boolean> {
  const key = secret();
  const [exp = "", mac = ""] = (await cookies()).get("tty_admin")?.value.split(".") ?? [];
  return !!key && Number(exp) > Date.now() && same(mac, sign(exp, key));
}

export async function login(input: string): Promise<Result> {
  const password = z.string().max(200).safeParse(input);
  const key = secret();
  const now = Date.now();
  while (attempts[0] !== undefined && attempts[0] < now - 600_000) attempts.shift();
  if (attempts.length >= 5) return { ok: false, error: "terlalu banyak percobaan, tunggu 10 menit" };
  if (!key || !password.success || !same(sign(password.data, key), sign(key, key))) {
    attempts.push(now);
    return { ok: false, error: "akses ditolak" };
  }
  const exp = String(now + TTL);
  (await cookies()).set("tty_admin", `${exp}.${sign(exp, key)}`, { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", maxAge: TTL / 1000 });
  return { ok: true };
}

export async function logout(): Promise<void> { (await cookies()).delete("tty_admin"); }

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
