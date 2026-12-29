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
      {doc.raw ? <pre className="whitespace-pre-wrap">{doc.body}</pre> : <Markdown source={doc.body} />}
      {doc.quiz && <p className="text-orange">📝 Ada kuis untuk artikel ini. Ketik: kuis ~/{doc.slug}</p>}
      {doc.post && doc.public && (
        <p className="text-dim">tautan: <Link href={`/p/${doc.slug}`} className="text-cyan underline">/p/{doc.slug}</Link> · komentar: comments {doc.slug}</p>
      )}
    </div>
  );
}

const style = (e: Entry) => (!e.item ? "text-purple font-bold" : e.item.kind === "post" ? "text-yellow" : e.item.kind === "file" ? "text-fg" : "text-cyan");

const icon = (e: Entry) => (!e.item ? "📁" : e.item.kind === "post" ? "📝" : e.item.kind === "file" ? "📄" : "📦");

export function Listing({ entries }: { entries: Entry[] }) {
  return (
    <ul className="flex flex-wrap gap-x-8">{entries.map((e) => (
      <li key={e.path + e.name} className={style(e)}><span aria-hidden className="select-none">{icon(e)} </span>{e.name}{e.item ? "" : "/"}{e.item?.draft ? " (draf)" : ""}</li>
    ))}</ul>
  );
}

type Group = { title: string; commands: { name: string; desc: string }[] };

export function Help({ groups }: { groups: Group[] }) {
  return (
    <div className="man">
      {groups.map((g, n) => (
        <section key={g.title} style={{ "--i": n * 2 } as CSSProperties} className="mb-2">
          <h2 className="font-bold text-orange">{g.title}</h2>
          <ul className="grid gap-x-6 pl-2 md:grid-cols-2">{g.commands.map((c) => (
            <li key={c.name} className="grid grid-cols-[12ch_1fr]"><b className="text-green">{c.name}</b><span>{c.desc}</span></li>
          ))}</ul>
        </section>
      ))}
      <p className="text-dim">Flag dan contoh tiap perintah: <b className="text-purple">man &lt;perintah&gt;</b> (q untuk keluar).</p>
      <p className="text-dim">Tab melengkapi · → terima saran · ↑/↓ riwayat · Ctrl+R cari · Ctrl+C batal · Ctrl+D keluar</p>
      <p className="text-dim">Sambung dengan | ; &amp;&amp; || · simpan dengan &gt; &gt;&gt; (admin) · pola * ? · .. atau nama folder untuk pindah</p>
    </div>
  );
}
