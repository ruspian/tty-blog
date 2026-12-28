import Link from "next/link";
import { addNote, listNotes, moderate, pendingNotes, readDoc, search, sendMail, type Note } from "@/app/actions";
import { PROFILE, WHOAMI } from "@/lib/profile";
import { Markdown } from "../Output";
import Neofetch from "../Neofetch";
import { count } from "@/lib/shell/flags";
import { at, copy } from "./util";
import type { Command, Ctx, Io } from "./types";

const CANCEL = ".batal";

/** Baris demi baris sampai "."; null kalau dibatalkan. */
async function body(ctx: Ctx): Promise<string | null> {
  ctx.print(<p className="text-dim">Tulis pesan. Akhiri dengan baris berisi &quot;.&quot; untuk mengirim, &quot;{CANCEL}&quot; atau Ctrl+C untuk batal.</p>);
  const out: string[] = [];
  for (;;) {
    const line = await ctx.ask(">");
    if (line === null || line === CANCEL) return null;
    if (line === ".") return out.join("\n");
    out.push(line);
  }
}

async function field(ctx: Ctx, prompt: string, max: number): Promise<string | null> {
  for (;;) {
    const value = await ctx.ask(prompt);
    if (value === null || value === CANCEL) return null;
    const trimmed = value.trim();
    if (trimmed && trimmed.length <= max) return trimmed;
    ctx.print(<p className="text-pink">wajib diisi, maksimal {max} karakter</p>);
  }
}

const cancelled = { err: "dibatalkan", code: 130 };
const show = (notes: Note[]) => notes.map((n) => `${n.name} · ${n.date}\n${n.body}`).join("\n\n");

async function write(io: Io, slug: string | null) {
  const name = await field(io.ctx, "Nama:", 40);
  const text = name === null ? null : await body(io.ctx);
  if (name === null || text === null) return cancelled;
  const res = await addNote({ slug, name, body: text });
  return res.ok ? { out: "Terkirim. Akan tampil setelah disetujui." } : { err: res.error };
}

export const CONTENT: Command[] = [
  {
    name: "search", usage: "search [-lT] [-t tag] [-n jumlah] <kata>", desc: "cari isi artikel dan proyek",
    options: [["-l", "hanya nama berkas"], ["-T", "cari di judul saja"], ["-t", "hanya yang punya tag ini", "tag"], ["-n", "batasi jumlah hasil", "jumlah"]],
    examples: ["search shell", "search -l -n 3 next"],
    run: async (io) => {
      const limit = count(io, "-n", 20);
      if (limit === null) return { err: "search: jumlah tidak valid" };
      const q = io.args.join(" ");
      if (!q) return { err: "cara pakai: search <kata>" };
      const tag = io.values.get("-t");
      const tagged = (slug: string) => !tag || !!io.ctx.vfs().file(slug)?.tags.includes(tag);
      const hits = (await search(q)).filter((h) => tagged(h.slug) && (!io.flags.has("-T") || h.title.toLowerCase().includes(q.toLowerCase()))).slice(0, limit);
      if (!hits.length) return { out: "tidak ada hasil", code: 1 };
      if (io.flags.has("-l")) return { out: hits.map((h) => h.slug).join("\n") };
      return {
        out: hits.map((h) => `${h.slug}: ${h.title}\n    ${h.snippet}`).join("\n"),
        node: <div>{hits.map((h) => <div key={h.slug}><p><span className="text-yellow">{h.slug}</span> : {h.title}</p><p className="pl-4 text-dim">{h.snippet}</p></div>)}</div>,
      };
    },
  },
  {
    name: "open", usage: "open [-pc] <berkas>", desc: "buka halaman artikel", complete: "path",
    options: [["-p", "cetak alamatnya saja"], ["-c", "salin tautan lengkap ke clipboard"]], examples: ["open hello-tty.md"],
    run: async (io) => {
      const doc = await readDoc(at(io, io.args[0] ?? ""));
      if (!doc) return { err: "cara pakai: open <berkas>" };
      const url = doc.post ? `/p/${doc.slug}` : /https:\/\/\S+$/.exec(doc.body)?.[0];
      if (!url || !doc.public) return { err: `open: ${io.args[0]}: tidak punya halaman publik` };
      if (io.flags.has("-c")) {
        const full = new URL(url, location.origin).href;
        return (await copy(full)) ? { out: `disalin: ${full}` } : { err: `open: clipboard diblokir browser, salin manual: ${full}` };
      }
      if (io.flags.has("-p")) return { out: url };
      return { node: <Link href={url} target="_blank" rel="noreferrer" className="text-cyan underline">{url}</Link> };
    },
  },
  {
    examples: ["comment hello-tty.md"],
    long: "Komentar tampil setelah disetujui admin. Ketik .batal atau Ctrl+C untuk batal.",
    name: "comment", usage: "comment <artikel.md>", desc: "tulis komentar", complete: "path",
    run: async (io) => {
      const doc = await readDoc(at(io, io.args[0] ?? ""));
      return doc?.post && doc.public ? write(io, doc.slug) : { err: "cara pakai: comment <artikel.md yang sudah terbit>" };
    },
  },
  {
    name: "comments", usage: "comments [-r] [-n jumlah] <artikel.md>", desc: "baca komentar", complete: "path",
    options: [["-n", "hanya n komentar terbaru", "jumlah"], ["-r", "urutkan dari yang terlama"]], examples: ["comments -n 5 hello-tty.md"],
    run: async (io) => {
      const limit = count(io, "-n", 50);
      if (limit === null) return { err: "comments: jumlah tidak valid" };
      if (!io.args[0]) return { err: "cara pakai: comments <artikel.md>" };
      const doc = await readDoc(at(io, io.args[0]));
      if (!doc?.post) return { err: `comments: ${io.args[0]}: artikel tidak ditemukan` };
      const notes = (await listNotes(doc.slug)).slice(0, limit);
      if (io.flags.has("-r")) notes.reverse();
      return { out: notes.length ? show(notes) : "belum ada komentar" };
    },
  },
  {
    name: "guestbook", usage: "guestbook [-r] [-n jumlah] [sign]", desc: "buku tamu", complete: ["sign"],
    options: [["-n", "hanya n isian terbaru", "jumlah"], ["-r", "urutkan dari yang terlama"]], examples: ["guestbook", "guestbook sign"],
    run: async (io) => {
      if (io.args[0] === "sign") return write(io, null);
      const limit = count(io, "-n", 50);
      if (limit === null) return { err: "guestbook: jumlah tidak valid" };
      const notes = (await listNotes(null)).slice(0, limit);
      if (io.flags.has("-r")) notes.reverse();
      return { out: `${notes.length ? show(notes) : "buku tamu masih kosong"}\n\nIsi dengan: guestbook sign` };
    },
  },
  {
    long: "Tanpa argumen menampilkan antrean. Bisa beberapa id sekaligus.",
    examples: ["moderate", "moderate ok <id> <id>", "moderate -a ok"],
    options: [["-a", "terapkan ke semua antrean (rm minta konfirmasi)"]],
    name: "moderate", usage: "moderate [-a] [ok|rm <id...>]", desc: "setujui atau hapus komentar", admin: true, complete: (args) => (args.length ? null : ["ok", "rm"]),
    run: async (io) => {
      const [action, ...given] = io.args;
      const all = io.flags.has("-a");
      const pending = !action || all ? await pendingNotes() : [];
      if (!pending) return { err: "akses ditolak, login dulu" };
      if (!action) return { out: pending.map((n) => `${n.id}  [${n.on ?? "buku tamu"}] ${n.name}: ${n.body}`).join("\n") || "tidak ada antrean" };
      const ids = all ? pending.map((n) => n.id) : given;
      if (all && !ids.length) return { out: "tidak ada antrean" };
      if ((action !== "ok" && action !== "rm") || !ids.length) return { err: "cara pakai: moderate [-a] [ok|rm <id...>]" };
      if (all && action === "rm" && (await io.ctx.ask(`moderate: hapus ${ids.length} kiriman? [y/N]`))?.toLowerCase() !== "y") return {};
      let done = 0;
      const errors: string[] = [];
      for (const id of ids) {
        const res = await moderate(id, action === "ok");
        if (res.ok) done++;
        else errors.push(`${id}: ${res.error}`);
      }
      return { out: done ? `${done} kiriman ${action === "ok" ? "disetujui" : "dihapus"}` : undefined, err: errors.join("\n") || undefined };
    },
  },
  {
    name: "mail", usage: "mail [-s subjek] <email-kamu>", desc: "kirim pesan ke saya",
    options: [["-s", "isi subjek langsung", "subjek"]], examples: ["mail -s 'Halo' kamu@contoh.com"],
    run: async (io) => {
      const email = io.args[0] ?? "";
      if (!/^\S+@\S+\.\S+$/.test(email)) return { err: "cara pakai: mail <email-kamu>" };
      const subject = io.values.get("-s")?.trim().slice(0, 120) || (await field(io.ctx, "Subjek:", 120));
      const text = subject === null ? null : await body(io.ctx);
      if (subject === null || text === null) return cancelled;
      const res = await sendMail({ email, subject, body: text });
      return res.ok ? { out: "Pesan tersimpan. Terima kasih." } : { err: res.error };
    },
  },
  { name: "whoami", usage: "whoami", desc: "tentang saya", run: (io) => ({ out: io.ctx.admin() ? "root" : "guest", node: io.piped ? undefined : <Markdown source={WHOAMI} /> }) },
  {
    name: "neofetch", usage: "neofetch", desc: "info sistem",
    run: (io) => {
      const vfs = io.ctx.vfs();
      const count = (dir: string): [number, number] => vfs.list(dir).reduce<[number, number]>(([p, q], e) => {
        if (e.item) return e.item.kind === "post" ? [p + 1, q] : e.item.kind === "project" ? [p, q + 1] : [p, q];
        if (e.path === "tags" || e.path === "projects") return [p, q];
        const [a, b] = count(e.path);
        return [p + a, q + b];
      }, [0, 0]);
      const [posts, projects] = count("");
      return { out: `${PROFILE.user}@${PROFILE.host}`, node: <Neofetch posts={posts} projects={projects} /> };
    },
  },
  { name: "rss", usage: "rss", desc: "alamat feed RSS", run: () => ({ out: "/rss.xml", node: <a href="/rss.xml" className="text-cyan underline">/rss.xml</a> }) },
];
