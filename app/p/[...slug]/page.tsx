import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { Doc } from "@/components/Output";

type Props = { params: Promise<{ slug: string[] }> };
const find = async (params: Props["params"]) => db.post.findFirst({ where: { slug: (await params).slug.map(decodeURIComponent).join("/"), draft: false } });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await find(params);
  return p ? { title: p.title, description: p.content.replace(/[#*`>\n]+/g, " ").trim().slice(0, 150) } : {};
}
export default async function Page({ params }: Props) {
  const p = await find(params);
  if (!p) notFound();
  return <main className="mx-auto max-w-[80ch] p-4"><Link href="/" className="text-cyan">← kembali ke terminal</Link><Doc source={p.content} /></main>;
}
