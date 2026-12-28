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

export async function copy(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

/** Judul (#), blok kode, atau tautan dari Markdown. Isi blok kode tidak dianggap judul/tautan. */
export function extract(markdown: string, what: "toc" | "code" | "links"): string {
  const code: string[] = [];
  const prose: string[] = [];
  let fence = "";
  for (const line of markdown.split("\n")) {
    const mark = /^\s*(```+|~~~+)/.exec(line)?.[1] ?? "";
    if (!fence && mark) { fence = mark; if (code.length) code.push(""); }
    else if (fence && mark.startsWith(fence)) fence = "";
    else (fence ? code : prose).push(line);
  }
  if (what === "code") return code.join("\n");
  if (what === "toc") {
    return prose.flatMap((l) => { const m = /^(#{1,6})\s+(.+)$/.exec(l); return m ? [`${"  ".repeat((m[1] ?? "").length - 1)}${m[2]}`] : []; }).join("\n");
  }
  return [...new Set(prose.join("\n").match(/https?:\/\/[^\s<>()"'`\]]+[^\s<>()"'`\].,;:!?]/g) ?? [])].join("\n");
}
