import { readDoc, search } from "@/app/actions";
import { formatDate, PROFILE } from "@/lib/profile";
import { count } from "@/lib/shell/flags";
import { allDirs } from "@/lib/shell/zsh";
import type { Entry } from "@/lib/shell/vfs";
import { Doc, Listing } from "../Output";
import { at, extract, input, lines, numbered } from "./util";
import type { Command, Io, Result } from "./types";

const label = (e: Entry) => (e.item ? e.name : `${e.name}/`);
const human = (n: number) => (n < 1024 ? `${n}B` : `${(n / 1024).toFixed(1)}K`);
const long = (e: Entry, readable = false) => {
  const mode = !e.item ? "drwxr-xr-x" : e.item.draft ? "-rw-------" : "-rw-r--r--";
  const date = e.item?.date ? formatDate(e.item.date, "medium") : "-";
  const extra = e.item ? `  ${e.item.title}${e.item.tags.map((t) => ` #${t}`).join("")}` : "";
  const size = e.item?.size ?? 0;
  return `${mode}  ${PROFILE.user}  ${(e.item ? (readable ? human(size) : String(size)) : "-").padStart(7)}  ${date.padStart(11)}  ${label(e)}${extra}`;
};
/** tags/ dan projects/ hanya cermin, jadi dilewati saat menelusuri. */
const virtual = (e: Entry) => e.path === "tags" || e.path === "projects";
const pattern = (glob: string, insensitive: boolean) => new RegExp(`^${glob.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".")}$`, insensitive ? "i" : "");

async function ls(io: Io): Promise<Result> {
  await io.ctx.refresh();
  const vfs = io.ctx.vfs();
  const has = (f: string) => io.flags.has(f);
  const errors: string[] = [];
  const groups: { title: string; entries: Entry[] }[] = [];
  const dots = (): Entry[] => (has("-a") ? [{ name: ".", path: "." }, { name: "..", path: ".." }] : []);
  const arrange = (entries: Entry[]) => {
    const sorted = [...entries];
    if (has("-t")) sorted.sort((a, b) => (b.item?.date ?? "").localeCompare(a.item?.date ?? ""));
    if (has("-S")) sorted.sort((a, b) => (b.item?.size ?? 0) - (a.item?.size ?? 0));
    return has("-r") ? sorted.reverse() : sorted;
  };
  const open = (path: string, title: string) => {
    const entries = arrange(vfs.list(path).filter((e) => has("-a") || has("-A") || !e.name.startsWith(".")));
    groups.push({ title, entries: [...dots(), ...entries] });
    if (has("-R")) for (const e of entries) if (!e.item && !virtual(e)) open(e.path, `${title.replace(/\/$/, "")}/${e.name}`);
  };
  for (const target of io.args.length ? io.args : ["."]) {
    const path = at(io, target);
    const file = vfs.file(path);
    if (vfs.isDir(path) && !has("-d")) open(path, target);
    else if (file || vfs.isDir(path)) groups.push({ title: "", entries: [{ name: target, path, item: file }] });
    else errors.push(`ls: ${target}: tidak ada berkas atau folder itu`);
  }
  const titled = groups.length > 1;
  const out = groups.map((g) => [...(titled && g.title ? [`${g.title}:`] : []), ...g.entries.map((e) => (has("-l") ? long(e, has("-h")) : label(e)))].join("\n")).join("\n");
  const plain = has("-l") || has("-1");
  return {
    err: errors.join("\n") || undefined,
    out: groups.length ? out : undefined,
    node: plain || !groups.length ? undefined : <div>{groups.map((g, i) => <div key={i}>{titled && g.title && <p>{g.title}:</p>}<Listing entries={g.entries} /></div>)}</div>,
  };
}

function tree(io: Io): Result {
  const depth = count(io, "-L", Infinity);
  if (depth === null || depth < 1) return { err: "tree: kedalaman tidak valid" };
  const target = io.args[0] ?? ".";
  const root = at(io, target);
  if (!io.ctx.vfs().isDir(root)) return { err: `tree: ${target}: bukan folder` };
  const out = [target];
  const walk = (path: string, shown: string, prefix: string, level: number) => {
    const entries = io.ctx.vfs().list(path).filter((e) => !virtual(e) && (!io.flags.has("-d") || !e.item) && (io.flags.has("-a") || !e.name.startsWith(".")));
    entries.forEach((e, i) => {
      const last = i === entries.length - 1;
      const full = `${shown}/${label(e)}`;
      const title = io.flags.has("-t") && e.item ? `  # ${e.item.title}` : "";
      out.push(`${prefix}${last ? "└── " : "├── "}${io.flags.has("-f") ? full : label(e)}${title}`);
      if (!e.item && level < depth) walk(e.path, full.replace(/\/$/, ""), prefix + (last ? "    " : "│   "), level + 1);
    });
  };
  walk(root, target.replace(/\/$/, ""), "", 1);
  return { out: out.join("\n") };
}

/** find memakai opsi panjang (-name), jadi dibaca sendiri. */
function find(io: Io): Result {
  const vfs = io.ctx.vfs();
  let start = ".";
  let name: RegExp | null = null;
  let type = "";
  let max = Infinity;
  let tag = "";
  let age = "";
  for (let i = 0; i < io.args.length; i++) {
    const a = io.args[i] ?? "";
    if (a === "-name" || a === "-iname") name = pattern(io.args[++i] ?? "", a === "-iname");
    else if (a === "-type") type = io.args[++i] ?? "";
    else if (a === "-maxdepth") max = Number(io.args[++i]);
    else if (a === "-tag") tag = io.args[++i] ?? "";
    else if (a === "-mtime") age = io.args[++i] ?? "";
    else if (a.startsWith("-")) return { err: `find: predikat tidak dikenal '${a}' (lihat: man find)` };
    else if (i === 0 && vfs.isDir(at(io, a))) start = a;
    else name = pattern(`*${a}*`, true);
  }
  if (Number.isNaN(max)) return { err: "find: -maxdepth butuh angka" };
  if (type && type !== "f" && type !== "d") return { err: "find: -type harus f atau d" };
  if (age && !/^[+-]\d+$/.test(age)) return { err: "find: -mtime harus -N (N hari terakhir) atau +N (lebih lama dari N hari)" };
  const recent = (date: string | null | undefined) => {
    if (!date) return false;
    const days = (Date.now() - new Date(date).getTime()) / 86_400_000;
    return age.startsWith("-") ? days < -Number(age) : days > Number(age);
  };
  const out: string[] = [];
  const visit = (path: string, shown: string, level: number) => {
    if (level > max) return;
    for (const e of vfs.list(path)) {
      if (virtual(e)) continue;
      const here = `${shown}/${e.name}`;
      if ((!name || name.test(e.name)) && (!type || (type === "d") === !e.item) && (!tag || e.item?.tags.includes(tag)) && (!age || recent(e.item?.date))) out.push(here);
      if (!e.item) visit(e.path, here, level + 1);
    }
  };
  visit(at(io, start), start.replace(/\/$/, ""), 1);
  return { out: out.join("\n") || undefined };
}

async function glow(io: Io): Promise<Result> {
  const width = count(io, "-w", 80);
  if (!width) return { err: "glow: lebar tidak valid" };
  const part = io.flags.has("-t") ? "toc" : io.flags.has("-c") ? "code" : io.flags.has("-l") ? "links" : null;
  if (!io.args.length || part || io.flags.has("-n") || io.flags.has("-p") || io.piped) {
    const { texts, err } = await input(io, "glow", io.args, !io.piped);
    const whole = texts.map((t) => t.text).join("\n");
    const all = part ? extract(whole, part) : whole;
    const out = io.flags.has("-n") ? numbered(all) : all;
    if (io.flags.has("-p") && !io.piped) {
      if (texts.length) io.ctx.page(out);
      return { err };
    }
    return { err, out: texts.length ? out : undefined };
  }
  const errors: string[] = [];
  const docs = [];
  for (const file of io.args) {
    const path = at(io, file);
    const folder = io.ctx.vfs().isDir(path);
    const doc = folder ? null : await readDoc(path, true);
    if (doc) docs.push(doc);
    else errors.push(`glow: ${file}: ${folder ? "adalah folder" : "berkas tidak ditemukan"}`);
  }
  return {
    err: errors.join("\n") || undefined,
    node: docs.length ? <div style={{ maxWidth: `${width}ch` }}>{docs.map((d) => <Doc key={d.slug} doc={d} />)}</div> : undefined,
  };
}

async function grep(io: Io): Promise<Result> {
  const has = (f: string) => io.flags.has(f);
  const [query, ...named] = io.args;
  if (query === undefined) return { err: "cara pakai: grep [opsi] <pola> [berkas...]  (lihat: man grep)", code: 2 };
  const numbers = ["-m", "-A", "-B", "-C"].map((f) => count(io, f, f === "-m" ? Infinity : 0));
  if (numbers.some((n) => n === null)) return { err: "grep: angka tidak valid", code: 2 };
  const [max = Infinity, after = 0, before = 0, context = 0] = numbers as number[];
  let re: RegExp;
  try {
    let source = !has("-F") ? query : query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (has("-w")) source = `(?<![\\w])(?:${source})(?![\\w])`;
    if (has("-x")) source = `^(?:${source})$`;
    re = new RegExp(source, has("-i") ? "gi" : "g");
  } catch {
    return { err: `grep: pola tidak valid: ${query}`, code: 2 };
  }

  let files = named;
  if (has("-r")) {
    const vfs = io.ctx.vfs();
    files = (named.length ? named : ["."]).flatMap((target) => {
      const root = at(io, target);
      if (!vfs.isDir(root)) return [target];
      const dirs = [root, ...allDirs(vfs, root)].filter((d) => d !== "tags" && !d.startsWith("tags/") && d !== "projects");
      return dirs.flatMap((d) => vfs.list(d).filter((e) => e.item).map((e) => `~/${e.path}`));
    });
  } else if (!files.length && io.stdin === null) {
    // Tanpa berkas dan tanpa pipe: cari di seluruh blog.
    if (io.flags.size) return { err: "grep: flag butuh berkas, pipe, atau -r", code: 2 };
    const hits = await search(query);
    return { out: hits.map((h) => `${h.slug}: ${h.snippet}`).join("\n") || undefined, code: hits.length ? 0 : 1 };
  }

  const { texts, err } = await input(io, "grep", files);
  const prefixed = !has("-h") && (has("-H") || has("-r") || texts.length > 1);
  let total = 0;
  const out: string[] = [];
  for (const { name, text } of texts) {
    const shown = name.replace(/^~\//, "");
    const all = lines(text);
    const found = all.map((_, i) => i).filter((i) => ((all[i] ?? "").search(re) >= 0) !== has("-v")).slice(0, max);
    total += found.length;
    const prefix = (n: number, sep: string) => `${prefixed ? shown + sep : ""}${has("-n") ? n + 1 + sep : ""}`;
    if (has("-L")) { if (!found.length) out.push(shown); }
    else if (has("-l")) { if (found.length) out.push(shown); }
    else if (has("-c")) out.push(`${prefixed ? `${shown}:` : ""}${found.length}`);
    else if (has("-o")) {
      if (!has("-v")) for (const i of found) for (const m of (all[i] ?? "").match(re) ?? []) out.push(prefix(i, ":") + m);
    } else {
      const hit = new Set(found);
      const show = new Set(found.flatMap((i) => {
        const from = Math.max(0, i - (before || context));
        const to = Math.min(all.length - 1, i + (after || context));
        return Array.from({ length: to - from + 1 }, (_, k) => from + k);
      }));
      let last = -2;
      for (const i of [...show].sort((a, b) => a - b)) {
        if ((after || before || context) && out.length && i !== last + 1) out.push("--");
        out.push(prefix(i, hit.has(i) ? ":" : "-") + (all[i] ?? ""));
        last = i;
      }
    }
  }
  return { err, out: has("-q") || !out.length ? undefined : out.join("\n"), code: err ? 2 : total ? 0 : 1 };
}

export const FS: Command[] = [
  {
    name: "ls", usage: "ls [-laA1trSRdh] [folder...]", desc: "daftar isi folder", complete: "path", run: ls,
    options: [
      ["-l", "format panjang: izin, pemilik, tanggal, judul, tag"], ["-a", "semua, termasuk berkas tersembunyi, . dan .."], ["-A", "termasuk yang tersembunyi, tanpa . dan .."],
      ["-1", "satu nama per baris"], ["-t", "urutkan dari yang terbaru"], ["-r", "balik urutan"], ["-S", "urutkan dari yang terbesar"], ["-h", "ukuran mudah dibaca (dengan -l)"], ["-R", "masuk ke semua subfolder"], ["-d", "tampilkan foldernya, bukan isinya"],
    ],
    examples: ["ls -lhS", "ls -lt", "ls -R", "ll tags/nextjs"],
  },
  {
    name: "cd", usage: "cd [folder|-]", desc: "pindah directory", complete: "dir",
    long: "Tanpa argumen kembali ke ~. 'cd -' kembali ke folder sebelumnya. Ketik '..' atau nama folder saja juga bisa.",
    examples: ["cd tags/nextjs", "cd -"],
    run: (io) => {
      const [target = "~", extra] = io.args;
      if (extra !== undefined) return { err: "cd: terlalu banyak argumen" };
      const vfs = io.ctx.vfs();
      let path = target === "-" ? io.ctx.previous() : at(io, target);
      // Pintasan lama: cd <tag>
      if (!vfs.isDir(path) && vfs.tags.includes(target)) path = `tags/${target}`;
      if (!vfs.isDir(path)) return { err: `cd: ${target}: ${vfs.file(path) ? "bukan folder" : "folder tidak ditemukan"}` };
      io.ctx.cd(path);
      return target === "-" ? { out: `~/${path}` } : {};
    },
  },
  {
    name: "z", usage: "z [-lx] [kata...]", desc: "lompat ke folder yang sering dikunjungi", complete: "dir",
    options: [["-l", "daftar folder dan jumlah kunjungan"], ["-x", "lupakan folder sekarang"]],
    examples: ["z next", "z -l"],
    run: (io) => {
      if (io.flags.has("-x")) { io.ctx.forgetVisit(io.ctx.cwd()); return {}; }
      if (io.flags.has("-l")) {
        const all = Object.entries(io.ctx.visits()).sort((a, b) => b[1] - a[1]).map(([d, n]) => `${String(n).padStart(5)}  ~/${d}`);
        return { out: all.join("\n") || "belum ada riwayat folder" };
      }
      if (!io.args.length) { io.ctx.cd(""); return {}; }
      const exact = io.args.length === 1 ? at(io, io.args[0] ?? "") : "";
      const path = exact && io.ctx.vfs().isDir(exact) ? exact : io.ctx.jump(io.args);
      if (path === null) return { err: `z: tidak ada folder yang cocok dengan ${io.args.join(" ")}` };
      io.ctx.cd(path);
      return { out: `~/${path}` };
    },
  },
  { name: "pwd", usage: "pwd", desc: "posisi sekarang", run: (io) => ({ out: `${io.ctx.admin() ? "/root" : "/home/guest"}${io.ctx.cwd() ? `/${io.ctx.cwd()}` : ""}` }) },
  {
    name: "tree", usage: "tree [-adft] [-L kedalaman] [folder]", desc: "tampilan pohon", complete: "dir", run: tree,
    options: [["-a", "termasuk berkas tersembunyi"], ["-d", "hanya folder"], ["-f", "tampilkan path lengkap"], ["-t", "tampilkan judul di samping berkas"], ["-L", "batasi kedalaman", "angka"]],
    examples: ["tree -t", "tree -L 1", "tree -d"],
  },
  {
    name: "find", usage: "find [folder] [opsi] [kata]", desc: "cari nama berkas", complete: "path", raw: true, run: find,
    flags: ["-name", "-iname", "-type", "-maxdepth", "-tag", "-mtime"],
    options: [
      ["-name", "nama cocok dengan pola (* dan ?)", "pola"], ["-iname", "seperti -name, abaikan huruf besar/kecil", "pola"],
      ["-type", "f untuk berkas, d untuk folder", "f|d"], ["-maxdepth", "batasi kedalaman", "angka"],
      ["-tag", "punya tag ini", "tag"], ["-mtime", "-7: dibuat 7 hari terakhir; +30: lebih lama", "hari"],
    ],
    examples: ["find -name '*.md'", "find -type d -maxdepth 1", "find -tag nextjs -mtime -30"],
  },
  {
    name: "glow", usage: "glow [-nptcl] [-w lebar] <berkas...>", desc: "baca artikel", complete: "path", run: glow,
    long: "Tampilkan artikel atau proyek dengan Markdown yang dirapikan. Di dalam pipe keluarannya teks mentah.",
    options: [["-n", "teks mentah dengan nomor baris"], ["-p", "buka di pager (teks mentah)"], ["-t", "daftar isi (judul-judul saja)"], ["-c", "isi blok kode saja"], ["-l", "daftar tautan saja"], ["-w", "lebar tampilan dalam karakter", "lebar"]],
    examples: ["glow -t hello-tty.md", "glow -c hello-tty.md", "glow hello-tty.md", "glow -w 60 hello-tty.md"],
  },
  {
    name: "less", usage: "less [-NS] [berkas]", desc: "baca per layar", complete: "path",
    long: "Tombol: q keluar, j/k gulir baris, Space/b gulir layar, g/G awal/akhir, / cari, n hasil berikutnya.",
    options: [["-N", "tampilkan nomor baris"], ["-S", "jangan lipat baris panjang"]],
    examples: ["less -N hello-tty.md", "history | less"],
    run: async (io) => {
      const { texts, err } = await input(io, "less", io.args, true);
      const all = texts.map((t) => t.text).join("\n");
      if (io.piped) return { err, out: io.flags.has("-N") ? numbered(all) : all };
      if (texts.length) io.ctx.page(all, { numbers: io.flags.has("-N"), chop: io.flags.has("-S") });
      return { err };
    },
  },
  {
    name: "grep", usage: "grep [-ivnclLwxoEFrqhH] [-m n] [-ABC n] <pola> [berkas...]", desc: "cari teks", complete: (args) => (args.length ? "path" : null), run: grep,
    long: "Saring baris dari berkas atau pipe. Tanpa berkas, pipe, dan flag: cari di seluruh blog.",
    options: [
      ["-i", "abaikan huruf besar/kecil"], ["-v", "balik: baris yang tidak cocok"], ["-n", "nomor baris"], ["-c", "hitung baris yang cocok"],
      ["-l", "hanya nama berkas yang cocok"], ["-L", "hanya nama berkas yang tidak cocok"], ["-w", "kata utuh"], ["-x", "baris utuh"], ["-o", "hanya bagian yang cocok"],
      ["-E", "pola regex (sudah bawaan)"], ["-F", "pola teks biasa, bukan regex"], ["-r", "semua berkas dalam folder"], ["-q", "diam, hanya status keluar"],
      ["-h", "tanpa nama berkas"], ["-H", "selalu dengan nama berkas"], ["-m", "berhenti setelah n baris per berkas", "n"],
      ["-A", "n baris sesudahnya", "n"], ["-B", "n baris sebelumnya", "n"], ["-C", "n baris di sekitarnya", "n"],
    ],
    examples: ["grep -ri terminal", "glow hello-tty.md | grep -n -C 1 Tab"],
  },
];
