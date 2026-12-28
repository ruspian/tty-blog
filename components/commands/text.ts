import { count } from "@/lib/shell/flags";
import { readingTime } from "@/lib/profile";
import { input, lines } from "./util";
import type { Command, Io } from "./types";

const bytes = (s: string) => new TextEncoder().encode(s).length;

function slicer(name: "head" | "tail", desc: string): Command {
  return {
    name, desc, usage: `${name} [-qv] [-n jumlah | -c byte] [berkas...]`, complete: "path", numeric: true,
    long: `Tampilkan bagian ${name === "head" ? "awal" : "akhir"} berkas, bawaannya 10 baris.`,
    options: [
      ["-n", `jumlah baris${name === "tail" ? " (+N: mulai dari baris ke-N)" : ""}`, "jumlah"],
      ["-c", "jumlah karakter, bukan baris", "byte"],
      ["-q", "jangan tampilkan judul berkas"],
      ["-v", "selalu tampilkan judul berkas"],
    ],
    examples: [`${name} -n 5 hello-tty.md`, `history | ${name} -3`],
    run: async (io: Io) => {
      const raw = io.values.get("-n") ?? "";
      const from = name === "tail" && /^\+\d+$/.test(raw) ? Number(raw) : null;
      const n = from === null ? count(io, "-n", 10) : 0;
      const c = count(io, "-c", -1);
      if (n === null || c === null) return { err: `${name}: jumlah tidak valid` };
      const { texts, err } = await input(io, name, io.args);
      const cut = (t: string) => {
        if (c >= 0) return name === "head" ? t.slice(0, c) : c ? t.slice(-c) : "";
        const all = lines(t);
        if (from !== null) return all.slice(Math.max(0, from - 1)).join("\n");
        return (name === "head" ? all.slice(0, n) : n ? all.slice(-n) : []).join("\n");
      };
      const title = !io.flags.has("-q") && (io.flags.has("-v") || texts.length > 1);
      return { err, out: texts.length ? texts.map((t) => (title ? `==> ${t.name} <==\n` : "") + cut(t.text)).join("\n") : undefined };
    },
  };
}

export const TEXT: Command[] = [
  slicer("head", "baris awal"),
  slicer("tail", "baris akhir"),
  {
    name: "wc", usage: "wc [-lwcmLt] [berkas...]", desc: "hitung baris, kata, karakter", complete: "path",
    long: "Tanpa flag menampilkan baris, kata, dan byte.",
    options: [["-l", "jumlah baris"], ["-w", "jumlah kata"], ["-c", "jumlah byte"], ["-m", "jumlah karakter"], ["-L", "panjang baris terpanjang"], ["-t", "perkiraan waktu baca (menit)"]],
    examples: ["wc -w hello-tty.md", "ls -1 | wc -l"],
    run: async (io) => {
      const { texts, err } = await input(io, "wc", io.args);
      const wanted = io.flags.size ? io.flags : new Set(["-l", "-w", "-c"]);
      const out = texts.map(({ name, text }) => {
        const all: [string, number][] = [
          ["-l", lines(text).length], ["-w", text.split(/\s+/).filter(Boolean).length], ["-m", [...text].length], ["-c", bytes(text)],
          ["-L", Math.max(0, ...lines(text).map((l) => [...l].length))], ["-t", readingTime(text)],
        ];
        const nums = all.filter(([f]) => wanted.has(f)).map(([, v]) => (wanted.size === 1 ? String(v) : String(v).padStart(7))).join("");
        return name === "-" ? nums : `${nums} ${name}`;
      }).join("\n");
      return { err, out: texts.length ? out : undefined };
    },
  },
  {
    name: "sort", usage: "sort [-rnufR] [-k kolom] [-t pemisah] [berkas...]", desc: "urutkan baris", complete: "path",
    options: [
      ["-r", "urutan terbalik"], ["-n", "urutkan sebagai angka"], ["-u", "buang baris kembar"], ["-f", "abaikan huruf besar/kecil"],
      ["-R", "acak"], ["-k", "urutkan mulai dari kolom ke-N", "kolom"], ["-t", "karakter pemisah kolom", "pemisah"],
    ],
    examples: ["ls -1 | sort -r", "history | sort -k 2 -u"],
    run: async (io) => {
      const column = count(io, "-k", 1);
      if (!column) return { err: "sort: nomor kolom tidak valid" };
      const { texts, err } = await input(io, "sort", io.args);
      const sep = io.values.get("-t");
      const key = (l: string) => {
        const part = column === 1 ? l : (sep ? l.split(sep) : l.trim().split(/\s+/)).slice(column - 1).join(sep ?? " ");
        return io.flags.has("-f") ? part.toLowerCase() : part;
      };
      const compare = (a: string, b: string) => {
        if (io.flags.has("-n")) return (parseFloat(key(a)) || 0) - (parseFloat(key(b)) || 0);
        return io.flags.has("-f") ? key(a).localeCompare(key(b)) : key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0;
      };
      let all = texts.flatMap((t) => lines(t.text));
      if (io.flags.has("-R")) all = all.map((l) => [Math.random(), l] as const).sort((a, b) => a[0] - b[0]).map(([, l]) => l);
      else all.sort(compare);
      if (io.flags.has("-u")) all = all.filter((l, i) => all.findIndex((x) => key(x) === key(l)) === i);
      if (io.flags.has("-r")) all.reverse();
      return { err, out: texts.length ? all.join("\n") : undefined };
    },
  },
  {
    name: "uniq", usage: "uniq [-cdui] [berkas]", desc: "buang baris kembar berurutan", complete: "path",
    options: [["-c", "tampilkan jumlah kemunculan"], ["-d", "hanya baris yang kembar"], ["-u", "hanya baris yang tidak kembar"], ["-i", "abaikan huruf besar/kecil"]],
    examples: ["history | sort -k 2 | uniq -c"],
    run: async (io) => {
      const { texts, err } = await input(io, "uniq", io.args);
      const same = (a: string, b: string) => (io.flags.has("-i") ? a.toLowerCase() === b.toLowerCase() : a === b);
      const groups: [string, number][] = [];
      for (const line of texts.flatMap((t) => lines(t.text))) {
        const last = groups.at(-1);
        if (last && same(last[0], line)) last[1]++;
        else groups.push([line, 1]);
      }
      const kept = groups.filter(([, n]) => (!io.flags.has("-d") || n > 1) && (!io.flags.has("-u") || n === 1));
      return { err, out: texts.length ? kept.map(([l, n]) => (io.flags.has("-c") ? `${String(n).padStart(4)} ${l}` : l)).join("\n") : undefined };
    },
  },
  {
    name: "echo", usage: "echo [-neE] teks...", desc: "cetak teks", raw: true,
    long: "Variabel $USER, $PWD, $HOME, $HOSTNAME, $SHELL, dan $? diganti dengan nilainya.",
    options: [["-n", "tanpa baris baru di akhir"], ["-e", "terjemahkan \\n, \\t, dan \\\\"], ["-E", "jangan terjemahkan (bawaan)"]],
    examples: ["echo halo $USER", "echo -e 'satu\\ndua' | wc -l"],
    run: (io) => {
      let i = 0;
      let escapes = false;
      for (; /^-[neE]+$/.test(io.args[i] ?? ""); i++) {
        for (const f of (io.args[i] ?? "").slice(1)) if (f !== "n") escapes = f === "e";
      }
      const text = io.args.slice(i).join(" ");
      return { out: escapes ? text.replace(/\\([nt\\])/g, (_, c: string) => (c === "n" ? "\n" : c === "t" ? "\t" : "\\")) : text };
    },
  },
];
