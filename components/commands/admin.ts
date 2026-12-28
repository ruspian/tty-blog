import { inbox, login, logout, remove, setDraft, type Result as Done } from "@/app/admin";
import { openFile, touch } from "@/app/files";
import { mkdir, removeDir, transfer } from "@/app/fs";
import { count } from "@/lib/shell/flags";
import { at } from "./util";
import type { Command, Io, Result } from "./types";

/** Jalankan satu aksi per argumen, kumpulkan pesan galatnya. */
async function each(io: Io, cmd: string, names: string[], action: (path: string, name: string) => Promise<Done | null>, verb?: string): Promise<Result> {
  const errors: string[] = [];
  const done: string[] = [];
  for (const name of names) {
    const res = await action(at(io, name), name);
    if (res && !res.ok) errors.push(`${cmd}: ${name}: ${res.error.replace(new RegExp(`^${cmd}: `), "")}`);
    else if (res && verb) done.push(`${verb} '${name}'`);
  }
  await io.ctx.refresh();
  return { err: errors.join("\n") || undefined, out: done.join("\n") || undefined };
}

const usage = (c: string): Result => ({ err: `cara pakai: ${c}` });
const verbose = (io: Io, verb: string) => (io.flags.has("-v") ? verb : undefined);
const VERBOSE = ["-v", "tampilkan yang dikerjakan"] as const;
const exists = (io: Io, path: string) => io.ctx.vfs().isDir(path) || !!io.ctx.vfs().file(path);
/** Path tujuan sebenarnya: kalau tujuan folder, berkas masuk ke dalamnya. */
const target = (io: Io, from: string, to: string) => (io.ctx.vfs().isDir(to) ? [to, from.slice(from.lastIndexOf("/") + 1)].filter(Boolean).join("/") : to);

async function confirm(io: Io, question: string): Promise<boolean> {
  return (await io.ctx.ask(`${question} [y/N]`))?.toLowerCase() === "y";
}

async function signIn(io: Io): Promise<Result> {
  const password = await io.ctx.ask("Kata sandi:", true);
  if (password === null) return { code: 130 };
  const res = await login(password);
  if (!res.ok) return { err: res.error };
  io.ctx.setAdmin(true);
  await io.ctx.refresh();
  return { out: "Berhasil masuk. Coba: nano halo.md" };
}

async function signOut(io: Io): Promise<Result> {
  if (!io.ctx.admin()) return { out: "sampai jumpa (tutup tab untuk benar-benar keluar)" };
  await logout();
  io.ctx.setAdmin(false);
  io.ctx.cd("");
  await io.ctx.refresh();
  return { out: "sudah keluar" };
}

function publisher(name: "publish" | "unpublish", desc: string): Command {
  const draft = name === "unpublish";
  return {
    name, desc, usage: `${name} [-anv] [artikel.md...]`, admin: true, complete: "path",
    options: [["-a", draft ? "semua artikel yang sudah terbit" : "semua draf"], ["-n", "simulasi: tampilkan saja, tidak diubah"], VERBOSE], examples: [`${name} catatan.md`, `${name} -a -v`],
    run: (io) => {
      const all: string[] = [];
      const collect = (dir: string) => {
        for (const e of io.ctx.vfs().list(dir)) {
          if (e.path === "tags" || e.path === "projects") continue;
          if (!e.item) collect(e.path);
          else if (e.item.kind === "post" && e.item.draft !== draft) all.push(`~/${e.path}`);
        }
      };
      if (io.flags.has("-a")) collect("");
      const names = io.flags.has("-a") ? all : io.args;
      if (!names.length) return io.flags.has("-a") ? { out: "tidak ada yang perlu diubah" } : usage(`${name} [-anv] [artikel.md...]`);
      if (io.flags.has("-n")) return { out: names.map((n) => `akan di-${name}: ${n.replace(/^~\//, "")}`).join("\n") };
      return each(io, name, names, (path) => setDraft(path, draft), verbose(io, name));
    },
  };
}

export const ADMIN: Command[] = [
  { name: "login", usage: "login", desc: "masuk sebagai admin", run: signIn },
  { name: "logout", usage: "logout", desc: "keluar admin", run: signOut },
  { name: "exit", usage: "exit", desc: "keluar (Ctrl+D)", run: signOut },
  {
    name: "nano", usage: "nano [-v] <berkas>", desc: "edit berkas", admin: true, complete: "path",
    long: "Ctrl+O simpan, Ctrl+X keluar, Ctrl+K potong baris, Ctrl+U tempel.",
    options: [["-v", "hanya baca"]], examples: ["nano catatan.md", "nano -v catatan.md"],
    run: async (io) => {
      const [name] = io.args;
      if (!name) return usage("nano [-v] <berkas>");
      const path = at(io, name);
      if (io.flags.has("-v") && !io.ctx.vfs().file(path)) return { err: `nano: ${name}: berkas tidak ditemukan` };
      const res = await openFile(path);
      if (!res.ok) return { err: `nano: ${res.error}` };
      io.ctx.edit(path, res.text, io.flags.has("-v"));
      return {};
    },
  },
  {
    name: "touch", usage: "touch [-c] <berkas...>", desc: "buat berkas kosong", admin: true, complete: "path",
    options: [["-c", "jangan buat berkas baru"]], examples: ["touch catatan.md"],
    run: (io) => (io.args.length ? each(io, "touch", io.args, async (path) => (io.flags.has("-c") && !exists(io, path) ? null : touch(path))) : usage("touch [-c] <berkas...>")),
  },
  {
    name: "mkdir", usage: "mkdir [-pv] <folder...>", desc: "buat folder", admin: true, complete: "dir",
    options: [["-p", "buat juga folder induknya"], VERBOSE], examples: ["mkdir -p catatan/linux"],
    run: (io) => (io.args.length ? each(io, "mkdir", io.args, (path) => mkdir(path, io.flags.has("-p")), verbose(io, "membuat folder")) : usage("mkdir [-pv] <folder...>")),
  },
  {
    name: "rmdir", usage: "rmdir [-pv] <folder...>", desc: "hapus folder kosong", admin: true, complete: "dir",
    options: [["-p", "hapus juga induk yang jadi kosong"], VERBOSE], examples: ["rmdir -p catatan/linux"],
    run: (io) => {
      if (!io.args.length) return usage("rmdir [-pv] <folder...>");
      return each(io, "rmdir", io.args, async (path) => {
        let res = await removeDir(path, true);
        for (let dir = path; res.ok && io.flags.has("-p") && dir.includes("/"); ) {
          dir = dir.slice(0, dir.lastIndexOf("/"));
          if (!(await removeDir(dir, true)).ok) break;
        }
        return res;
      }, verbose(io, "menghapus folder"));
    },
  },
  {
    name: "rm", usage: "rm [-rfivd] <berkas...>", desc: "hapus berkas atau folder", admin: true, complete: "path",
    options: [["-r", "hapus folder beserta isinya"], ["-R", "sama dengan -r"], ["-f", "tanpa konfirmasi, abaikan yang tidak ada"], ["-i", "selalu tanya dulu"], ["-d", "hapus folder kosong"], VERBOSE],
    examples: ["rm catatan.md", "rm -rf arsip"],
    run: async (io) => {
      if (!io.args.length) return usage("rm [-rfivd] <berkas...>");
      if (!io.ctx.admin()) return { err: "rm: akses ditolak" };
      const force = io.flags.has("-f") && !io.flags.has("-i");
      const recursive = io.flags.has("-r") || io.flags.has("-R");
      return each(io, "rm", io.args, async (path) => {
        const folder = io.ctx.vfs().isDir(path);
        if (folder && !recursive && !io.flags.has("-d")) return { ok: false, error: "adalah folder (pakai rm -r)" };
        if (!folder && !io.ctx.vfs().file(path)) return force ? null : { ok: false, error: "berkas tidak ditemukan" };
        if (folder && !recursive && io.ctx.vfs().list(path).length) return { ok: false, error: "folder tidak kosong" };
        if (!force && !(await confirm(io, `rm: hapus '${path}'${folder && recursive ? " beserta isinya" : ""}?`))) return null;
        return folder ? removeDir(path, !recursive) : remove(path);
      }, verbose(io, "menghapus"));
    },
  },
  {
    name: "mv", usage: "mv [-inv] <asal...> <tujuan>", desc: "pindah atau ganti nama", admin: true, complete: "path",
    options: [["-i", "tanya sebelum memindah"], ["-n", "lewati kalau tujuan sudah ada"], VERBOSE], examples: ["mv draf.md catatan/", "mv -v lama.md baru.md"],
    run: (io) => {
      const to = io.args.at(-1);
      const from = io.args.slice(0, -1);
      if (to === undefined || !from.length) return usage("mv [-inv] <asal...> <tujuan>");
      if (from.length > 1 && !io.ctx.vfs().isDir(at(io, to))) return { err: `mv: ${to}: bukan folder` };
      return each(io, "mv", from, async (path) => {
        const dest = target(io, path, at(io, to));
        if (io.flags.has("-n") && exists(io, dest)) return null;
        if (io.flags.has("-i") && !(await confirm(io, `mv: pindahkan '${path}' ke '${dest}'?`))) return null;
        return transfer(path, at(io, to), false);
      }, verbose(io, "memindahkan"));
    },
  },
  {
    name: "cp", usage: "cp [-rinv] <asal> <tujuan>", desc: "salin berkas atau folder", admin: true, complete: "path",
    long: "Salinan artikel selalu berstatus draf.",
    options: [["-r", "salin folder beserta isinya"], ["-i", "tanya sebelum menyalin"], ["-n", "lewati kalau tujuan sudah ada"], VERBOSE],
    examples: ["cp a.md b.md", "cp -r catatan cadangan"],
    run: (io) => {
      const [from, to, extra] = io.args;
      if (!from || !to || extra !== undefined) return usage("cp [-rinv] <asal> <tujuan>");
      return each(io, "cp", [from], async (path) => {
        if (io.ctx.vfs().isDir(path) && !io.flags.has("-r")) return { ok: false, error: "adalah folder (pakai cp -r)" };
        const dest = target(io, path, at(io, to));
        if (io.flags.has("-n") && exists(io, dest)) return null;
        if (io.flags.has("-i") && !(await confirm(io, `cp: salin '${path}' ke '${dest}'?`))) return null;
        return transfer(path, at(io, to), true);
      }, verbose(io, "menyalin"));
    },
  },
  publisher("publish", "terbitkan artikel"),
  publisher("unpublish", "jadikan draf"),
  {
    name: "inbox", usage: "inbox [-r] [-g kata] [-n jumlah]", desc: "baca pesan masuk", admin: true,
    options: [["-n", "hanya n pesan terbaru", "jumlah"], ["-g", "hanya pesan yang memuat kata ini", "kata"], ["-r", "urutkan dari yang terlama"]], examples: ["inbox -n 3", "inbox -g kerja"],
    run: async (io) => {
      const limit = count(io, "-n", 50);
      if (limit === null) return { err: "inbox: jumlah tidak valid" };
      const m = await inbox();
      if (m === null) return { err: "akses ditolak, login dulu" };
      const word = io.values.get("-g")?.toLowerCase();
      const found = m.filter((x) => !word || x.toLowerCase().includes(word)).slice(0, limit);
      if (io.flags.has("-r")) found.reverse();
      return { out: found.join("\n\n") || (word ? "tidak ada pesan yang cocok" : "kotak masuk kosong") };
    },
  },
];
