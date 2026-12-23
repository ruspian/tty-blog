import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import type { Item } from "@/app/actions";

export function Doc({ source }: { source: string }) {
  return <article className="md max-w-[80ch]"><Markdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}>{source}</Markdown></article>;
}

const icon = (i: Item) => (i.kind === "post" ? "📄" : "📁");
const color = (i: Item) => (i.kind === "post" ? "text-yellow" : "text-cyan");

export function Listing({ items, long = false }: { items: Item[]; long?: boolean }) {
  if (!items.length) return <p className="text-dim">tidak ada file.</p>;
  return <ul className={long ? "" : "flex flex-wrap gap-x-8"}>{items.map((i) => (
    <li key={i.kind + i.slug} className="flex flex-wrap gap-x-3">
      <span className={color(i)}>{icon(i)} {i.slug}</span>
      {long && <><span>{i.title}</span><span className="text-dim">{i.tags.map((t) => `#${t}`).join(" ")}</span></>}
    </li>))}</ul>;
}

export function Tree({ items }: { items: Item[] }) {
  return <div><p className="text-cyan">.</p>{items.map((i, n) => (
    <p key={i.kind + i.slug}><span className="text-dim">{n === items.length - 1 ? "└── " : "├── "}</span><span className={color(i)}>{icon(i)} {i.slug}</span></p>))}</div>;
}

export function Usage({ name }: { name: string }) {
  const found = MAN.filter(([c]) => c.split(" ").includes(name));
  return <div>{found.length ? found.map(([c, d]) => <p key={c}><b className="text-purple">{c}</b> : {d}</p>) : <p className="text-dim">{name}: tidak ada panduan khusus</p>}</div>;
}

const MAN: [string, string][] = [
  ["ls", "daftar artikel dan proyek"], ["cat <name>", "baca artikel atau proyek"],
  ["cd <tag|projects|~>", "saring menurut topik"], ["whoami", "tentang saya"],
  ["mail <your-email>", "kirim pesan ke saya"], ["sound on|off", "suara ketikan"],
  ["crt on|off", "efek garis CRT"], ["clear", "bersihkan layar"], ["pwd / history", "posisi sekarang, riwayat perintah"],
  ["login / logout", "masuk / keluar admin"], ["ls -l", "daftar lengkap dengan judul dan tag"], ["neofetch", "info sistem"], ["tree", "tampilan pohon"],
  ["grep <kata>", "cari artikel atau proyek"], ["echo <teks>", "cetak teks"], ["date", "tanggal dan jam"], ["uname -a", "info kernel"],
  ["<perintah> --help", "bantuan per perintah"],
  ["publish / unpublish <file>", "terbitkan atau jadikan draf (admin)"], ["inbox", "baca pesan masuk (admin)"],
  ["theme <nama>", "monokai, dracula, gruvbox"], ["cowsay / fortune / matrix", "iseng"],
  ["head / tail / wc <file>", "baca sebagian, hitung"], ["less <file>", "baca per layar, q keluar"], ["find <kata>", "cari nama file"],
  ["a | grep x", "pipe"], ["a && b ; c", "sambung perintah"], ["alias x='...'", "nama pendek, !! ulangi"], ["man <perintah>", "panduan satu perintah"],
  ["Ctrl+L/A/E/U/R", "bersih, awal, akhir, hapus, cari riwayat"],
  ["mkdir <folder>", "buat folder (admin)"], ["mv / cp <asal> <tujuan>", "pindah atau salin (admin)"], ["rm -rf <folder>", "hapus folder (admin)"],
  ["nano <file>", "edit file (admin)"], ["touch <file>", "buat file kosong (admin)"],
  ["rm <slug>", "hapus (admin)"],
];
export function Help({ admin = false }: { admin?: boolean }) {
  const list = MAN.filter(([, d]) => admin || !d.includes("admin"));
  return <div className="man">{list.map(([c, d], n) => (
    <p key={c} style={{ "--i": n } as React.CSSProperties} className="grid sm:grid-cols-[24ch_1fr]">
      <b className="text-purple">{c}</b><span>{d}</span></p>))}
    <p style={{ "--i": list.length } as React.CSSProperties} className="text-dim">Tab melengkapi, ↑/↓ membuka riwayat, Ctrl+C membatalkan.</p></div>;
}
