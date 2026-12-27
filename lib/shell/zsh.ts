import { tokenize } from "./parse";
import type { Vfs } from "./vfs";

/** Saran ala zsh-autosuggestions: riwayat terbaru yang berawalan sama. Mengembalikan sisanya saja. */
export function suggestion(line: string, history: readonly string[]): string {
  if (!line.trim()) return "";
  for (let i = history.length - 1; i >= 0; i--) {
    const h = history[i] ?? "";
    if (h.length > line.length && h.startsWith(line)) return h.slice(line.length);
  }
  return "";
}

/** Riwayat berawalan `prefix` (tanpa kembar), urut lama ke baru. Dipakai panah atas/bawah. */
export function matching(prefix: string, history: readonly string[]): string[] {
  const seen = new Set<string>();
  return [...history].reverse().filter((h) => h.startsWith(prefix) && h !== prefix && !seen.has(h) && seen.add(h)).reverse();
}

export type Kind = "" | "command" | "unknown" | "string" | "operator" | "option" | "variable";

/** Jenis warna untuk setiap karakter di baris yang sedang diketik. */
export function highlight(line: string, isCommand: (name: string) => boolean): Kind[] {
  const kinds: Kind[] = Array<Kind>(line.length).fill("");
  let head = true;
  for (const t of tokenize(line).tokens) {
    if (t.type === "op") {
      kinds.fill("operator", t.start, t.end);
      head = t.op !== ">" && t.op !== ">>";
      continue;
    }
    const text = t.parts.map((p) => p.text).join("");
    if (head) {
      const ok = isCommand(text);
      kinds.fill(ok ? "command" : "unknown", t.start, t.end);
      head = text === "sudo";
      continue;
    }
    if (line.charAt(t.start) === "-") kinds.fill("option", t.start, t.end);
    let quote = "";
    for (let i = t.start; i < t.end; i++) {
      const c = line.charAt(i);
      if (!quote && (c === '"' || c === "'")) { quote = c; kinds[i] = "string"; }
      else if (quote) { kinds[i] = "string"; if (c === quote) quote = ""; }
      else if (c === "$") {
        const name = /^\$(\?|\w+)/.exec(line.slice(i, t.end))?.[0] ?? "$";
        kinds.fill("variable", i, i + name.length);
        i += name.length - 1;
      }
    }
  }
  return kinds;
}

/** `..`, `...`, atau nama folder diketik sendirian = pindah ke sana. */
export function autocd(name: string, vfs: Vfs, cwd: string): string | null {
  const up = /^\.{2,}$/.test(name) ? Array(name.length - 1).fill("..").join("/") : name;
  const path = vfs.locate(cwd, up);
  return vfs.isDir(path) ? path : null;
}

export function allDirs(vfs: Vfs, from = ""): string[] {
  return vfs.list(from).filter((e) => !e.item).flatMap((e) => [e.path, ...allDirs(vfs, e.path)]);
}

/** Perintah z: folder yang cocok, diutamakan yang sering dikunjungi. */
export function jump(query: string[], dirs: readonly string[], visits: Readonly<Record<string, number>>): string | null {
  const words = query.map((q) => q.toLowerCase());
  const found = dirs.filter((d) => {
    let at = 0;
    return words.every((w) => { const i = d.toLowerCase().indexOf(w, at); at = i + w.length; return i >= 0; });
  });
  const last = words.at(-1) ?? "";
  const score = (d: string) => (visits[d] ?? 0) * 10 + (d.slice(d.lastIndexOf("/") + 1).toLowerCase().includes(last) ? 5 : 0) - d.length / 100;
  return found.sort((a, b) => score(b) - score(a))[0] ?? null;
}
