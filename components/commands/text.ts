import { input, lines, options } from "./util";
import type { Command, Io } from "./types";

/** head dan tail: -n 5 atau -5 */
function slicer(name: "head" | "tail", desc: string): Command {
  return {
    name, desc, usage: `${name} [-n jumlah] [berkas...]`, flags: ["-n"], complete: "path",
    run: async (io: Io) => {
      let n = 10;
      const files: string[] = [];
      for (let i = 0; i < io.args.length; i++) {
        const a = io.args[i] ?? "";
        if (a === "-n") n = Number(io.args[++i]);
        else if (/^-n?\d+$/.test(a)) n = Number(a.replace(/\D/g, ""));
        else files.push(a);
      }
      if (!Number.isInteger(n) || n < 0) return { err: `${name}: jumlah baris tidak valid` };
      const { texts, err } = await input(io, name, files);
      const cut = (t: string) => (name === "head" ? lines(t).slice(0, n) : n ? lines(t).slice(-n) : []).join("\n");
      return { err, out: texts.length ? texts.map((t) => (texts.length > 1 ? `==> ${t.name} <==\n` : "") + cut(t.text)).join("\n") : undefined };
    },
  };
}

export const TEXT: Command[] = [
  slicer("head", "baris awal"),
  slicer("tail", "baris akhir"),
  {
    name: "wc", usage: "wc [-lwc] [berkas...]", desc: "hitung baris, kata, karakter", flags: ["-l", "-w", "-c"], complete: "path",
    run: async (io) => {
      const { flags, rest } = options(io.args);
      const { texts, err } = await input(io, "wc", rest);
      const out = texts.map(({ name, text }) => {
        const all: [string, number][] = [["l", lines(text).length], ["w", text.split(/\s+/).filter(Boolean).length], ["c", text.length]];
        const nums = all.filter(([f]) => !flags.size || flags.has(f)).map(([, v]) => (flags.size === 1 ? String(v) : String(v).padStart(7))).join("");
        return name === "-" ? nums : `${nums} ${name}`;
      }).join("\n");
      return { err, out: texts.length ? out : undefined };
    },
  },
  {
    name: "sort", usage: "sort [-rnu] [berkas...]", desc: "urutkan baris", flags: ["-r", "-n", "-u"], complete: "path",
    run: async (io) => {
      const { flags, rest } = options(io.args);
      const { texts, err } = await input(io, "sort", rest);
      let all = texts.flatMap((t) => lines(t.text)).sort((a, b) => (flags.has("n") ? (parseFloat(a) || 0) - (parseFloat(b) || 0) : a.localeCompare(b)));
      if (flags.has("u")) all = [...new Set(all)];
      if (flags.has("r")) all.reverse();
      return { err, out: texts.length ? all.join("\n") : undefined };
    },
  },
  {
    name: "uniq", usage: "uniq [-c] [berkas]", desc: "buang baris kembar berurutan", flags: ["-c"], complete: "path",
    run: async (io) => {
      const { flags, rest } = options(io.args);
      const { texts, err } = await input(io, "uniq", rest);
      const groups: [string, number][] = [];
      for (const line of texts.flatMap((t) => lines(t.text))) {
        const last = groups.at(-1);
        if (last && last[0] === line) last[1]++;
        else groups.push([line, 1]);
      }
      return { err, out: texts.length ? groups.map(([l, n]) => (flags.has("c") ? `${String(n).padStart(4)} ${l}` : l)).join("\n") : undefined };
    },
  },
  {
    name: "echo", usage: "echo [-n] teks", desc: "cetak teks ($USER, $PWD, $?)", flags: ["-n"],
    run: (io) => ({ out: io.args.slice(io.args[0] === "-n" ? 1 : 0).join(" ") }),
  },
];
