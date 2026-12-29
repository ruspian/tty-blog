"use server";
import { cookies } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/db";
import { allow, clientIp } from "@/lib/server";
import { normalize, quizzesOf } from "@/lib/game/kuis";
import { quizId, readSolved, writeSolved } from "@/lib/game/progres";
import { levels } from "@/lib/game/server";

const COOKIE = "tty_kuis";
const solvedCounts = async () => readSolved((await cookies()).get(COOKIE)?.value ?? "");

async function chains() {
  const posts = await db.post.findMany({ where: { draft: false }, select: { slug: true, content: true }, orderBy: { slug: "asc" } });
  return posts.flatMap((p) => {
    const list = quizzesOf(p.slug, p.content);
    return list.length ? [{ slug: p.slug, list }] : [];
  });
}

/** question = soal yang sedang terbuka, null kalau rantai artikel ini sudah tamat. */
export type Entry = { slug: string; question: string | null; done: number; total: number };

const entry = ({ slug, list }: { slug: string; list: { question: string }[] }, solved: ReadonlyMap<string, number>): Entry => {
  const done = Math.min(solved.get(quizId(slug)) ?? 0, list.length);
  return { slug, question: list[done]?.question ?? null, done, total: list.length };
};

/** null = fitur belum diaktifkan (GAME_SECRET kosong). Jawaban dan soal yang belum terbuka tidak dikirim. */
export async function quizList(): Promise<Entry[] | null> {
  if (!levels()) return null;
  const solved = await solvedCounts();
  return (await chains()).map((c) => entry(c, solved));
}

export async function quizAnswer(slug: string, input: string): Promise<{ ok: true; all: Entry[] } | { ok: false; error: string }> {
  const answer = z.string().max(100).safeParse(input);
  if (!levels()) return { ok: false, error: "kuis belum diaktifkan di server ini" };
  const all = await chains();
  const chain = all.find((c) => c.slug === slug);
  if (!chain) return { ok: false, error: "artikel itu belum punya kuis" };
  const solved = await solvedCounts();
  const { done } = entry(chain, solved);
  const quiz = chain.list[done];
  if (!quiz) return { ok: false, error: "semua soal artikel ini sudah kamu jawab" };
  if (!(await allow(`kuis:${await clientIp()}`, 400, 600_000))) return { ok: false, error: "terlalu banyak tebakan, tunggu 10 menit" };
  if (!answer.success || !quiz.answers.some((a) => normalize(a) === normalize(answer.data))) return { ok: false, error: `belum tepat. Baca lagi: glow ~/${slug}` };
  solved.set(quizId(slug), done + 1);
  (await cookies()).set(COOKIE, writeSolved(solved), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 365 * 86_400 });
  return { ok: true, all: all.map((c) => entry(c, solved)) };
}

export async function quizReset(): Promise<void> {
  (await cookies()).delete(COOKIE);
}
