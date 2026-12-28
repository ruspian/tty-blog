"use server";
import { cookies } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/profile";
import { allow, clientIp } from "@/lib/server";
import { CHAMPION, COOKIE, progress, token } from "@/lib/game/server";
import { ENDING } from "@/lib/game/story";

export type Mission = { number: number; total: number; title: string; story: string; goal: string };
export type State = { mission: Mission | null; hints: string[]; done: number; total: number; codes: string[]; ending: string | null };

async function read(codes?: string[]): Promise<State | null> {
  const p = await progress();
  if (!p) return null;
  const done = codes ? codes.length : p.done;
  const level = p.all[done];
  return {
    mission: level ? { number: done + 1, total: p.all.length, title: level.title, story: level.story, goal: level.goal } : null,
    hints: level?.hints ?? [],
    done, total: p.all.length, codes: codes ?? p.codes,
    ending: level ? null : ENDING,
  };
}

export async function gameState(): Promise<State | null> {
  return read();
}

const store = async (done: number) => (await cookies()).set(COOKIE, token(done), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 365 * 86_400 });

export async function answer(input: string): Promise<{ ok: true; state: State } | { ok: false; error: string }> {
  const code = z.string().trim().toLowerCase().max(60).safeParse(input);
  const p = await progress();
  if (!p) return { ok: false, error: "misi belum diaktifkan di server ini" };
  const level = p.all[p.done];
  if (!level) return { ok: false, error: "semua misi sudah selesai, ketik: juara <nama>" };
  if (!(await allow(`jawab:${await clientIp()}`, 40, 600_000))) return { ok: false, error: "terlalu banyak tebakan, tunggu 10 menit" };
  if (!code.success || code.data !== level.code) return { ok: false, error: "kode salah. Cek lagi, atau ketik: hint" };
  const codes = [...p.codes, level.code];
  await store(codes.length);
  const state = await read(codes);
  return state ? { ok: true, state } : { ok: false, error: "misi tidak tersedia" };
}

export async function resetGame(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

export async function champions(): Promise<string[]> {
  const rows = await db.comment.findMany({ where: { postId: null, body: { startsWith: CHAMPION } }, orderBy: { createdAt: "asc" }, take: 100 });
  return rows.map((r, i) => `${String(i + 1).padStart(3)}. ${r.name}  (${formatDate(r.createdAt, "medium")})`);
}

export async function claim(input: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const name = z.string().trim().regex(/^[\p{L}\p{N} ._-]{2,30}$/u).safeParse(input);
  const p = await progress();
  if (!p || p.done < p.all.length) return { ok: false, error: "selesaikan semua misi dulu" };
  if (!name.success) return { ok: false, error: "nama 2-30 karakter: huruf, angka, spasi, titik, strip" };
  if (await db.comment.findFirst({ where: { postId: null, name: name.data, body: { startsWith: CHAMPION } } })) return { ok: false, error: "nama itu sudah ada di papan juara" };
  if (!(await allow(`juara:${await clientIp()}`, 2, 86_400_000))) return { ok: false, error: "batas pendaftaran harian tercapai" };
  await db.comment.create({ data: { name: name.data, body: CHAMPION, approved: true } });
  return { ok: true };
}
