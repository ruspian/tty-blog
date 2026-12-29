import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { db } from "@/lib/db";
import { listNotes } from "@/app/actions";
import { isAdmin } from "@/app/admin";
import { Markdown } from "@/components/Output";
import { stripQuiz } from "@/lib/game/kuis";
import { formatDate, PROFILE, readingTime } from "@/lib/profile";

type Props = { params: Promise<{ slug: string[] }> };
const find = cache(async (slug: string) => db.post.findFirst({ where: { slug, draft: false } }));
const slugOf = async (params: Props["params"]) => (await params).slug.join("/");
const plain = (md: string) => md.replace(/^#{1,6} .*$/gm, "").replace(/```[\s\S]*?```/g, "").replace(/[#*`>|_\n]+/g, " ").trim().slice(0, 150);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await find(await slugOf(params));
  if (!p) return {};
  const url = `/p/${p.slug}`;
  const description = plain(stripQuiz(p.content)) || p.title;
  return { title: p.title, description, alternates: { canonical: url }, openGraph: { title: p.title, description, url, type: "article", publishedTime: p.createdAt.toISOString(), authors: [PROFILE.user] } };
}

export default async function Page({ params }: Props) {
  const p = await find(await slugOf(params));
  if (!p) notFound();
  const counted = !(await isAdmin());
  if (counted) await db.post.update({ where: { id: p.id }, data: { views: { increment: 1 } } });
  const comments = await listNotes(p.slug);
  return (
    <main className="mx-auto max-w-[80ch] p-4">
      <Link href="/" className="text-cyan">← kembali ke terminal</Link>
      <p className="mt-4 text-dim">{formatDate(p.createdAt)} · {readingTime(p.content)} menit baca · {p.views + Number(counted)} dibaca</p>
      <Markdown source={stripQuiz(p.content)} />
      <section className="mt-8 border-t border-dim pt-4">
        <h2 className="font-bold text-orange">Komentar ({comments.length})</h2>
        {comments.map((c) => <div key={c.id} className="my-3"><p className="text-dim">{c.name} · {c.date}</p><p className="whitespace-pre-wrap">{c.body}</p></div>)}
        <p className="text-dim">Mau berkomentar? Buka terminal, ketik <code className="text-yellow">comment {p.slug}</code></p>
      </section>
    </main>
  );
}
