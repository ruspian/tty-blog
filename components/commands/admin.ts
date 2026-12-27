import { inbox, login, logout, remove, setDraft, type Result as Done } from "@/app/admin";
import { openFile, touch } from "@/app/files";
import { mkdir, removeDir, transfer } from "@/app/fs";
import { at, options } from "./util";
import type { Command, Io, Result } from "./types";

/** Jalankan satu aksi per argumen, kumpulkan pesan galatnya. */
async function each(io: Io, cmd: string, names: string[], action: (path: string, name: string) => Promise<Done | null>): Promise<Result> {
  const errors: string[] = [];
  for (const name of names) {
    const res = await action(at(io, name), name);
    if (res && !res.ok) errors.push(`${cmd}: ${name}: ${res.error.replace(new RegExp(`^${cmd}: `), "")}`);
  }
  await io.ctx.refresh();
  return { err: errors.join("\n") || undefined };
}

const usage = (c: string): Result => ({ err: `cara pakai: ${c}` });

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
  return {
    name, desc, usage: `${name} <artikel.md...>`, admin: true, complete: "path",
    run: (io) => (io.args.length ? each(io, name, io.args, (path) => setDraft(path, name === "unpublish")) : usage(`${name} <artikel.md...>`)),
  };
}

export const ADMIN: Command[] = [
  { name: "login", usage: "login", desc: "masuk sebagai admin", run: signIn },
  { name: "logout", usage: "logout", desc: "keluar admin", run: signOut },
  { name: "exit", usage: "exit", desc: "keluar", run: signOut },
  {
    name: "nano", usage: "nano <berkas>", desc: "edit berkas", admin: true, complete: "path",
    run: async (io) => {
      const [name] = io.args;
      if (!name) return usage("nano <berkas>");
      const path = at(io, name);
      const res = await openFile(path);
      if (!res.ok) return { err: `nano: ${res.error}` };
      io.ctx.edit(path, res.text);
      return {};
    },
  },
  { name: "touch", usage: "touch <berkas...>", desc: "buat berkas kosong", admin: true, complete: "path", run: (io) => (io.args.length ? each(io, "touch", io.args, (path) => touch(path)) : usage("touch <berkas...>")) },
  {
    name: "mkdir", usage: "mkdir [-p] <folder...>", desc: "buat folder", admin: true, flags: ["-p"], complete: "dir",
    run: (io) => {
      const { flags, rest } = options(io.args);
      return rest.length ? each(io, "mkdir", rest, (path) => mkdir(path, flags.has("p"))) : usage("mkdir [-p] <folder...>");
    },
  },
  { name: "rmdir", usage: "rmdir <folder...>", desc: "hapus folder kosong", admin: true, complete: "dir", run: (io) => (io.args.length ? each(io, "rmdir", io.args, (path) => removeDir(path, true)) : usage("rmdir <folder...>")) },
  {
    name: "rm", usage: "rm [-rf] <berkas...>", desc: "hapus berkas atau folder", admin: true, flags: ["-r", "-f"], complete: "path",
    run: async (io) => {
      const { flags, rest } = options(io.args);
      if (!rest.length) return usage("rm [-rf] <berkas...>");
      if (!io.ctx.admin()) return { err: "rm: akses ditolak" };
      const force = flags.has("f");
      return each(io, "rm", rest, async (path) => {
        const folder = io.ctx.vfs().isDir(path);
        if (folder && !flags.has("r") && !flags.has("R")) return { ok: false, error: "adalah folder (pakai rm -r)" };
        if (!folder && !io.ctx.vfs().file(path)) return force ? null : { ok: false, error: "berkas tidak ditemukan" };
        if (!force && (await io.ctx.ask(`rm: hapus '${path}'${folder ? " beserta isinya" : ""}? [y/N]`))?.toLowerCase() !== "y") return null;
        return folder ? removeDir(path) : remove(path);
      });
    },
  },
  {
    name: "mv", usage: "mv <asal...> <tujuan>", desc: "pindah atau ganti nama", admin: true, complete: "path",
    run: (io) => {
      const to = io.args.at(-1);
      const from = io.args.slice(0, -1);
      if (to === undefined || !from.length) return usage("mv <asal...> <tujuan>");
      if (from.length > 1 && !io.ctx.vfs().isDir(at(io, to))) return { err: `mv: ${to}: bukan folder` };
      return each(io, "mv", from, (path) => transfer(path, at(io, to), false));
    },
  },
  {
    name: "cp", usage: "cp <asal> <tujuan>", desc: "salin berkas", admin: true, complete: "path",
    run: (io) => {
      const [from, to, extra] = io.args;
      if (!from || !to || extra !== undefined) return usage("cp <asal> <tujuan>");
      return each(io, "cp", [from], (path) => transfer(path, at(io, to), true));
    },
  },
  publisher("publish", "terbitkan artikel"),
  publisher("unpublish", "jadikan draf"),
  {
    name: "inbox", usage: "inbox", desc: "baca pesan masuk", admin: true,
    run: async () => {
      const m = await inbox();
      return m === null ? { err: "akses ditolak, login dulu" } : { out: m.join("\n\n") || "kotak masuk kosong" };
    },
  },
];
