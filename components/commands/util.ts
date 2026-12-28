import { readDoc } from "@/app/actions";
import type { Io } from "./types";

export const at = (io: Io, path: string) => io.ctx.vfs().locate(io.ctx.cwd(), path);
export const lines = (text: string) => (text ? text.replace(/\n$/, "").split("\n") : []);
export const numbered = (text: string) => lines(text).map((l, i) => `${String(i + 1).padStart(6)}  ${l}`).join("\n");

/** Isi berkas yang disebut, atau stdin kalau tidak ada nama berkas. */
export async function input(io: Io, cmd: string, files: string[], counted = false): Promise<{ texts: { name: string; text: string }[]; err?: string }> {
  if (!files.length) return io.stdin === null ? { texts: [], err: `${cmd}: butuh nama berkas atau masukan dari pipe` } : { texts: [{ name: "-", text: io.stdin }] };
  const texts: { name: string; text: string }[] = [];
  const errors: string[] = [];
  for (const name of files) {
    const path = at(io, name);
    if (io.ctx.vfs().isDir(path)) { errors.push(`${cmd}: ${name}: adalah folder`); continue; }
    const doc = await readDoc(path, counted);
    if (doc) texts.push({ name, text: doc.body });
    else errors.push(`${cmd}: ${name}: berkas tidak ditemukan`);
  }
  return { texts, err: errors.join("\n") || undefined };
}
