"use server";
import { cookies } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/db";
import { allow, clientIp } from "@/lib/server";
import { normalize, quizOf } from "@/lib/game/kuis";
import { quizId, readSolved, writeSolved } from "@/lib/game/progres";
import { levels } from "@/lib/game/server";

const COOKIE = "tty_kuis";
const solvedIds = async () => readSolved((await cookies()).get(COOKIE)?.value ?? "");

async function quizzes() {
  const posts = await db.post.findMany({ where: { draft: false }, select: { slug: true, content: true }, orderBy: { slug: "asc" } });
  return posts.flatMap((p) => {
    const quiz = quizOf(p.slug, p.content);
    return quiz ? [{ slug: p.slug, ...quiz }] : [];
  });
}

export type Entry = { slug: string; question: string; done: boolean };

/** null = fitur belum diaktifkan (GAME_SECRET kosong). Jawaban tidak pernah dikirim. */
export async function quizList(): Promise<Entry[] | null> {
  if (!levels()) return null;
  const done = await solvedIds();
  return (await quizzes()).map(({ slug, question }) => ({ slug, question, done: done.has(quizId(slug)) }));
}

export async function quizAnswer(slug: string, input: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const answer = z.string().max(100).safeParse(input);
  if (!levels()) return { ok: false, error: "kuis belum diaktifkan di server ini" };
  const quiz = (await quizzes()).find((q) => q.slug === slug);
  if (!quiz) return { ok: false, error: "artikel itu belum punya kuis" };
  if (!(await allow(`kuis:${await clientIp()}`, 60, 600_000))) return { ok: false, error: "terlalu banyak tebakan, tunggu 10 menit" };
  if (!answer.success || !quiz.answers.some((a) => normalize(a) === normalize(answer.data))) return { ok: false, error: `belum tepat. Baca lagi: glow ~/${slug}` };
  const ids = (await solvedIds()).add(quizId(slug));
  (await cookies()).set(COOKIE, writeSolved(ids), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 365 * 86_400 });
  return { ok: true };
}

export async function quizReset(): Promise<void> {
  (await cookies()).delete(COOKIE);
}
