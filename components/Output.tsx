import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import type { Item } from "@/app/actions";

export function Doc({ source }: { source: string }) {
  return <article className="md max-w-[80ch]"><Markdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}>{source}</Markdown></article>;
}

export function Listing({ items }: { items: Item[] }) {
  if (!items.length) return <p className="text-dim">direktori kosong. coba: cd ~</p>;
  return <ul>{items.map((i) => (
    <li key={i.kind + i.slug} className="flex flex-wrap gap-x-3">
      <span className="text-yellow">{i.slug}</span><span>{i.title}</span>
      <span className="text-dim">{i.kind === "post" ? "artikel" : "proyek"}</span><span className="text-cyan">{i.tags.map((t) => `#${t}`).join(" ")}</span>
    </li>))}</ul>;
}

const MAN: [string, string][] = [
  ["ls", "daftar artikel dan proyek"], ["cat <name>", "baca artikel atau proyek"],
  ["cd <tag|projects|~>", "saring menurut topik"], ["whoami", "tentang saya"],
  ["mail <your-email>", "kirim pesan ke saya"], ["sound on|off", "suara ketikan"],
  ["crt on|off", "efek garis CRT"], ["clear", "bersihkan layar"], ["pwd / history", "posisi sekarang, riwayat perintah"],
  ["login / logout", "masuk / keluar admin"], ["new <slug>", "tulis atau timpa (admin)"], ["nano <file>", "edit file (admin)"], ["touch <file>", "buat file kosong (admin)"],
  ["rm <slug>", "hapus (admin)"],
];
export function Help() {
  return <div className="man">{MAN.map(([c, d], n) => (
    <p key={c} style={{ "--i": n } as React.CSSProperties} className="grid sm:grid-cols-[24ch_1fr]">
      <b className="text-purple">{c}</b><span>{d}</span></p>))}
    <p style={{ "--i": MAN.length } as React.CSSProperties} className="text-dim">Tab melengkapi, ↑/↓ membuka riwayat, Ctrl+C membatalkan.</p></div>;
}
