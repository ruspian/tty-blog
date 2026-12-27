import { readDoc, search } from "@/app/actions";
import { formatDate, PROFILE } from "@/lib/profile";
import type { Entry } from "@/lib/shell/vfs";
import { Doc, Listing } from "../Output";
import { at, input, lines, options } from "./util";
import type { Command, Io, Result } from "./types";

const label = (e: Entry) => (e.item ? e.name : `${e.name}/`);
const long = (e: Entry) => {
  const mode = !e.item ? "drwxr-xr-x" : e.item.draft ? "-rw-------" : "-rw-r--r--";
  const date = e.item?.date ? formatDate(e.item.date, "medium") : "-";
  const extra = e.item ? `  ${e.item.title}${e.item.tags.map((t) => ` #${t}`).join("")}` : "";
  return `${mode}  ${PROFILE.user}  ${date.padStart(11)}  ${label(e)}${extra}`;
};

async function ls(io: Io): Promise<Result> {
  await io.ctx.refresh();
  const { flags, rest } = options(io.args);
  const vfs = io.ctx.vfs();
  const targets = rest.length ? rest : ["."];
  const errors: string[] = [];
  const groups: { title: string; entries: Entry[] }[] = [];
  for (const target of targets) {
    const path = at(io, target);
    const file = vfs.file(path);
    if (vfs.isDir(path)) groups.push({ title: target, entries: vfs.list(path) });
    else if (file) groups.push({ title: "", entries: [{ name: target, path, item: file }] });
    else errors.push(`ls: ${target}: tidak ada berkas atau folder itu`);
  }
  for (const g of groups) {
    if (flags.has("t")) g.entries.sort((a, b) => (b.item?.date ?? "").localeCompare(a.item?.date ?? ""));
    if (flags.has("r")) g.entries.reverse();
  }
  const titled = groups.length > 1;
  const out = groups.map((g) => [...(titled && g.title ? [`${g.title}:`] : []), ...g.entries.map(flags.has("l") ? long : label)].join("\n")).join("\n");
  const plain = flags.has("l") || flags.has("1");
  return {
    err: errors.join("\n") || undefined,
    out: groups.length ? out : undefined,
    node: plain || !groups.length ? undefined : <div>{groups.map((g, i) => <div key={i}>{titled && g.title && <p>{g.title}:</p>}<Listing entries={g.entries} /></div>)}</div>,
  };
}

function walk(io: Io, path: string, prefix: string, out: string[]) {
  const vfs = io.ctx.vfs();
  const entries = vfs.list(path).filter((e) => e.path !== "tags" && e.path !== "projects");
  entries.forEach((e, i) => {
    const last = i === entries.length - 1;
    out.push(`${prefix}${last ? "└── " : "├── "}${label(e)}`);
    if (!e.item) walk(io, e.path, prefix + (last ? "    " : "│   "), out);
  });
}

function find(io: Io): Result {
  const vfs = io.ctx.vfs();
  let start = ".";
  let name = "";
  let type = "";
  for (let i = 0; i < io.args.length; i++) {
    const a = io.args[i] ?? "";
    if (a === "-name") name = io.args[++i] ?? "";
    else if (a === "-type") type = io.args[++i] ?? "";
    else if (i === 0 && vfs.isDir(at(io, a))) start = a;
    else name = `*${a}*`;
  }
  const re = name ? new RegExp(`^${name.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".")}$`, "i") : null;
  const out: string[] = [];
  const visit = (path: string, shown: string) => {
    for (const e of vfs.list(path)) {
      if (e.path === "tags" || e.path === "projects") continue;
      const here = `${shown}/${e.name}`;
      if ((!re || re.test(e.name)) && (!type || (type === "d") === !e.item)) out.push(here);
      if (!e.item) visit(e.path, here);
    }
  };
  visit(at(io, start), start.replace(/\/$/, ""));
  return { out: out.join("\n") || undefined };
}

async function glow(io: Io): Promise<Result> {
  const { flags, rest } = options(io.args);
  if (!rest.length || flags.size || io.piped) {
    const { texts, err } = await input(io, "glow", rest, !io.piped);
    const all = texts.map((t) => t.text).join("\n");
    const out = flags.has("n") ? lines(all).map((l, i) => `${String(i + 1).padStart(6)}  ${l}`).join("\n") : all;
    return { err, out: texts.length ? out : undefined };
  }
  const errors: string[] = [];
  const docs = [];
  for (const file of rest) {
    const path = at(io, file);
    const doc = io.ctx.vfs().isDir(path) ? null : await readDoc(path, true);
    if (doc) docs.push(doc);
    else errors.push(`glow: ${file}: ${io.ctx.vfs().isDir(path) ? "adalah folder" : "berkas tidak ditemukan"}`);
  }
  return {
    err: errors.join("\n") || undefined,
    node: docs.length ? <>{docs.map((d) => <Doc key={d.slug} doc={d} />)}</> : undefined,
  };
}

async function grep(io: Io): Promise<Result> {
  const { flags, rest } = options(io.args);
  const [pattern, ...files] = rest;
  if (pattern === undefined) return { err: "cara pakai: grep [-ivnc] <kata> [berkas...]", code: 2 };
  // Tanpa berkas dan tanpa pipe: cari di seluruh blog.
  if (!files.length && io.stdin === null) {
    const hits = await search(pattern);
    return { out: hits.map((h) => `${h.slug}: ${h.snippet}`).join("\n") || undefined, code: hits.length ? 0 : 1 };
  }
  const { texts, err } = await input(io, "grep", files);
  const needle = flags.has("i") ? pattern.toLowerCase() : pattern;
  let total = 0;
  const out = texts.flatMap(({ name, text }) => {
    const found = lines(text)
      .map((line, i) => ({ line, n: i + 1 }))
      .filter(({ line }) => (flags.has("i") ? line.toLowerCase() : line).includes(needle) !== flags.has("v"));
    total += found.length;
    const prefix = texts.length > 1 ? `${name}:` : "";
    return flags.has("c") ? [`${prefix}${found.length}`] : found.map((f) => `${prefix}${flags.has("n") ? `${f.n}:` : ""}${f.line}`);
  });
  return { err, out: out.length ? out.join("\n") : undefined, code: err ? 2 : total ? 0 : 1 };
}

export const FS: Command[] = [
  { name: "ls", usage: "ls [-l1tr] [folder...]", desc: "daftar isi folder", flags: ["-l", "-a", "-1", "-t", "-r"], complete: "path", run: ls },
  {
    name: "cd", usage: "cd [folder|-]", desc: "pindah directory", complete: "dir",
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
    name: "z", usage: "z <kata>", desc: "lompat ke folder yang sering dikunjungi", complete: "dir",
    run: (io) => {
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
    name: "tree", usage: "tree [folder]", desc: "tampilan pohon", complete: "dir",
    run: (io) => {
      const path = at(io, io.args[0] ?? ".");
      if (!io.ctx.vfs().isDir(path)) return { err: `tree: ${io.args[0]}: bukan folder` };
      const out = [io.args[0] ?? "."];
      walk(io, path, "", out);
      return { out: out.join("\n") };
    },
  },
  { name: "find", usage: "find [folder] [-name pola] [-type f|d]", desc: "cari nama berkas", flags: ["-name", "-type"], complete: "path", run: find },
  { name: "glow", usage: "glow [-n] <berkas...>", desc: "baca artikel", flags: ["-n"], complete: "path", run: glow },
  {
    name: "less", usage: "less [berkas]", desc: "baca per layar (q keluar, / cari)", complete: "path",
    run: async (io) => {
      const { texts, err } = await input(io, "less", options(io.args).rest, true);
      if (io.piped) return { err, out: texts.map((t) => t.text).join("\n") };
      if (texts.length) io.ctx.page(texts.map((t) => t.text).join("\n"));
      return { err };
    },
  },
  { name: "grep", usage: "grep [-ivnc] <kata> [berkas...]", desc: "saring baris / cari di blog", flags: ["-i", "-v", "-n", "-c"], complete: (args) => (args.length ? "path" : null), run: grep },
];
