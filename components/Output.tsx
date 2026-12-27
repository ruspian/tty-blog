import Link from "next/link";
import type { CSSProperties } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import type { Doc as Document } from "@/app/actions";
import type { Entry } from "@/lib/shell/vfs";

export function Markdown({ source }: { source: string }) {
  return <article className="md max-w-[80ch]"><ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}>{source}</ReactMarkdown></article>;
}

export function Doc({ doc }: { doc: Document }) {
  return (
    <div>
      {doc.meta && <p className="text-dim">{doc.meta}</p>}
      <Markdown source={doc.body} />
      {doc.post && doc.public && (
        <p className="text-dim">tautan: <Link href={`/p/${doc.slug}`} className="text-cyan underline">/p/{doc.slug}</Link> · komentar: comments {doc.slug}</p>
      )}
    </div>
  );
}

const style = (e: Entry) => (!e.item ? "text-purple font-bold" : e.item.kind === "post" ? "text-yellow" : "text-cyan");

const icon = (e: Entry) => (!e.item ? "📁" : e.item.kind === "post" ? "📝" : "📦");

export function Listing({ entries }: { entries: Entry[] }) {
  return (
    <ul className="flex flex-wrap gap-x-8">{entries.map((e) => (
      <li key={e.path + e.name} className={style(e)}><span aria-hidden className="select-none">{icon(e)} </span>{e.name}{e.item ? "" : "/"}{e.item?.draft ? " (draf)" : ""}</li>
    ))}</ul>
  );
}

export function Help({ commands }: { commands: { usage: string; desc: string }[] }) {
  return (
    <div className="man">{commands.map((c, n) => (
      <p key={c.usage} style={{ "--i": n / 3 } as CSSProperties} className="grid sm:grid-cols-[36ch_1fr]">
        <b className="text-purple">{c.usage}</b><span>{c.desc}</span>
      </p>))}
      <p className="text-dim">Tab melengkapi; tekan lagi untuk memilih di menu. → menerima saran. ↑/↓ riwayat sesuai awalan, Ctrl+R cari, Ctrl+C batal, Ctrl+D keluar.</p>
      <p className="text-dim">Sambung perintah dengan | ; &amp;&amp; || dan simpan hasil dengan &gt; atau &gt;&gt; (admin). Pola * dan ? juga jalan. Ketik .. atau nama folder untuk langsung pindah.</p>
    </div>
  );
}
