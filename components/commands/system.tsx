import { formatDate, PROFILE, SITE } from "@/lib/profile";
import { applyTheme, THEME_NAMES } from "../theme";
import { PROMPT_THEMES } from "../Prompt";
import { Help } from "../Output";
import { count } from "@/lib/shell/flags";
import { manual } from "./manual";
import type { Command, Io } from "./types";

const FORTUNES = ["Bug hari ini adalah fitur besok.", "Commit kecil, tidur nyenyak.", "Selalu baca pesan errornya dulu.", "Backup dulu, baru berani."];

const toggle = (name: "crt" | "sound", desc: string): Command => ({
  name, desc, usage: `${name} on|off`, complete: ["on", "off"], examples: [`${name} on`],
  run: (io: Io) => {
    const [arg] = io.args;
    if (arg !== "on" && arg !== "off") return { err: `cara pakai: ${name} on|off` };
    io.ctx.setPref(name, arg === "on");
    return { out: `${name} ${arg}` };
  },
});

export const SYSTEM: Command[] = [
  {
    name: "help", usage: "help [-a]", desc: "daftar perintah",
    options: [["-a", "tampilkan juga perintah tersembunyi"]],
    run: (io) => {
      const list = [...io.ctx.commands().values()].filter((c) => (!c.hidden || io.flags.has("-a")) && (!c.admin || io.ctx.admin()));
      const groups = [...new Set(list.map((c) => c.group ?? ""))].map((title) => ({ title, commands: list.filter((c) => c.group === title) }));
      const text = groups.map((g) => `${g.title}\n${g.commands.map((c) => `  ${c.name.padEnd(12)} ${c.desc}`).join("\n")}`).join("\n\n");
      return { out: text, node: <Help groups={groups} /> };
    },
  },
  {
    name: "man", usage: "man [-fk] <perintah>", desc: "panduan lengkap dan daftar flag", complete: "command",
    options: [["-f", "ringkasan satu baris"], ["-k", "cari perintah menurut kata kunci"]],
    examples: ["man ls", "man -k hapus"],
    run: (io) => {
      const [name] = io.args;
      if (!name) return { err: "Mau panduan apa? Contoh: man ls" };
      const all = io.ctx.commands();
      if (io.flags.has("-k")) {
        const word = name.toLowerCase();
        const found = [...all.values()].filter((c) => [c.name, c.desc, ...(c.options ?? []).map((o) => o[1])].join(" ").toLowerCase().includes(word));
        return found.length ? { out: found.map((c) => `${c.name.padEnd(12)} - ${c.desc}`).join("\n") } : { err: `${name}: tidak ada yang cocok` };
      }
      const c = all.get(io.ctx.aliases.get(name)?.split(" ")[0] ?? name);
      if (!c) return { err: `tidak ada panduan untuk ${name}` };
      if (io.flags.has("-f")) return { out: `${c.name} - ${c.desc}` };
      if (io.piped) return { out: manual(c) };
      io.ctx.page(manual(c));
      return {};
    },
  },
  {
    name: "which", usage: "which <perintah...>", desc: "lokasi perintah", complete: "command",
    run: (io) => {
      const found = io.args.flatMap((n) => (io.ctx.aliases.has(n) ? [`${n}: alias untuk ${io.ctx.aliases.get(n)}`] : io.ctx.commands().has(n) ? [`/usr/bin/${n}`] : []));
      return { out: found.join("\n") || undefined, code: found.length === io.args.length && found.length ? 0 : 1 };
    },
  },
  {
    name: "type", usage: "type [-t] <perintah...>", desc: "jenis perintah", complete: "command",
    options: [["-t", "cetak jenisnya saja: alias atau builtin"]],
    run: (io) => {
      const kind = (n: string) => (io.ctx.aliases.has(n) ? "alias" : io.ctx.commands().has(n) ? "builtin" : "");
      const out = io.flags.has("-t")
        ? io.args.map(kind).filter(Boolean)
        : io.args.map((n) => (kind(n) === "alias" ? `${n} adalah alias untuk \`${io.ctx.aliases.get(n)}'` : kind(n) ? `${n} adalah perintah bawaan` : `${n}: tidak ditemukan`));
      return { out: out.join("\n") || undefined, code: io.args.every(kind) && io.args.length ? 0 : 1 };
    },
  },
  {
    name: "history", usage: "history [-c] [-d nomor] [n]", desc: "riwayat perintah",
    long: "!! mengulang perintah terakhir, !n perintah ke-n, !awalan perintah terakhir berawalan itu.",
    options: [["-c", "hapus semua riwayat"], ["-d", "hapus satu baris", "nomor"]], examples: ["history 10", "history -d 3"],
    run: (io) => {
      if (io.flags.has("-c")) { io.ctx.clearHistory(); return {}; }
      if (io.flags.has("-d")) {
        const n = count(io, "-d", 0);
        return n && io.ctx.deleteHistory(n) ? {} : { err: "history: nomor tidak ada" };
      }
      const all = io.ctx.history().map((h, i) => `${String(i + 1).padStart(5)}  ${h}`);
      return { out: all.slice(-(Number(io.args[0]) || all.length)).join("\n") };
    },
  },
  {
    name: "alias", usage: "alias [-p] [nama=perintah]", desc: "nama pendek", complete: "command",
    options: [["-p", "tampilkan semua alias"]], examples: ["alias l='ls -1'"],
    run: (io) => {
      const spec = io.args.join(" ");
      const m = /^([\w.-]+)=(.+)$/.exec(spec);
      if (m) { io.ctx.aliases.set(m[1] ?? "", m[2] ?? ""); return {}; }
      const all = [...io.ctx.aliases].filter(([k]) => !spec || k === spec);
      return all.length || !spec ? { out: all.map(([k, v]) => `alias ${k}='${v}'`).join("\n") } : { err: `alias: ${spec}: tidak ditemukan` };
    },
  },
  {
    name: "unalias", usage: "unalias [-a] <nama...>", desc: "hapus alias", complete: "command",
    options: [["-a", "hapus semua alias"]],
    run: (io) => {
      if (io.flags.has("-a")) { io.ctx.aliases.clear(); return {}; }
      const missing = io.args.filter((n) => !io.ctx.aliases.delete(n));
      return { err: missing.length ? `unalias: ${missing.join(" ")}: tidak ditemukan` : undefined };
    },
  },
  {
    name: "sudo", usage: "sudo <perintah>", desc: "coba saja", complete: "command", raw: true,
    run: (io) => (io.ctx.admin() && io.args.length ? io.ctx.exec(io.args, io.stdin, io.piped) : { err: "Usaha yang bagus. Kejadian ini akan dilaporkan." }),
  },
  { name: "clear", usage: "clear", desc: "bersihkan layar (Ctrl+L)", run: (io) => { io.ctx.clear(); return {}; } },
  {
    name: "date", usage: "date [-uIR]", desc: "tanggal dan jam",
    options: [["-u", "waktu UTC"], ["-I", "format ISO (YYYY-MM-DD)"], ["-R", "format RFC email"]], examples: ["date -I"],
    run: (io) => {
      const now = new Date();
      const zone = io.flags.has("-u") ? "UTC" : SITE.timeZone;
      if (io.flags.has("-I")) return { out: now.toLocaleDateString("sv-SE", { timeZone: zone }) };
      if (io.flags.has("-R")) return { out: now.toUTCString().replace("GMT", "+0000") };
      const day = now.toLocaleDateString("id-ID", { dateStyle: "full", timeZone: zone });
      return { out: `${day} ${now.toLocaleTimeString("id-ID", { timeZone: zone })} ${io.flags.has("-u") ? "UTC" : "WITA"}` };
    },
  },
  {
    name: "uname", usage: "uname [-asnrmo]", desc: "info kernel",
    options: [["-a", "semua"], ["-s", "nama kernel"], ["-n", "nama mesin"], ["-r", "versi"], ["-m", "arsitektur"], ["-o", "sistem operasi"]],
    examples: ["uname -a"],
    run: (io) => {
      const parts: [string, string][] = [["-s", "Terminal"], ["-n", PROFILE.host], ["-r", "1.0"], ["-m", "x86_64"], ["-o", "web"]];
      const chosen = parts.filter(([f]) => io.flags.has("-a") || io.flags.has(f));
      return { out: chosen.length ? chosen.map(([, v]) => v).join(" ") : "Terminal" };
    },
  },
  { name: "hostname", usage: "hostname", desc: "nama mesin", run: () => ({ out: PROFILE.host }) },
  { name: "true", usage: "true", desc: "selalu sukses", hidden: true, run: () => ({ code: 0 }) },
  { name: "false", usage: "false", desc: "selalu gagal", hidden: true, run: () => ({ code: 1 }) },
  {
    name: "theme", usage: `theme [-l] ${THEME_NAMES.join("|")}`, desc: "ganti warna", complete: THEME_NAMES,
    options: [["-l", "daftar tema"]], examples: ["theme dracula"],
    run: (io) => (io.flags.has("-l") ? { out: THEME_NAMES.join("\n") } : applyTheme(io.args[0] ?? "") ? {} : { err: `cara pakai: theme ${THEME_NAMES.join("|")}` }),
  },
  {
    name: "zsh-theme", usage: `zsh-theme [-l] ${PROMPT_THEMES.join("|")}`, desc: "ganti gaya prompt", complete: PROMPT_THEMES,
    options: [["-l", "daftar tema"]], examples: ["zsh-theme bash"],
    run: (io) => (io.flags.has("-l") ? { out: PROMPT_THEMES.join("\n") } : io.ctx.promptTheme(io.args[0] ?? "") ? {} : { err: `cara pakai: zsh-theme ${PROMPT_THEMES.join("|")}` }),
  },
  toggle("sound", "suara ketikan"),
  toggle("crt", "efek garis CRT"),
  {
    name: "cowsay", usage: "cowsay [-e mata] [-T lidah] [-t] [teks]", desc: "sapi bicara",
    options: [["-e", "dua karakter mata", "mata"], ["-T", "dua karakter lidah", "lidah"], ["-t", "sapi berpikir"]], examples: ["cowsay -e ^^ halo"],
    run: (io) => {
      const eyes = (io.values.get("-e") ?? "oo").slice(0, 2);
      const tongue = (io.values.get("-T") ?? "  ").slice(0, 2);
      const [open, close, trail] = io.flags.has("-t") ? ["(", ")", "o"] : ["<", ">", "\\"];
      return { out: `${open} ${io.args.join(" ") || io.stdin || "moo"} ${close}\n   ${trail}  ^__^\n    ${trail} (${eyes})\\_______\n      (__)\\       )\\/\\\n       ${tongue} ||----w |\n          ||     ||` };
    },
  },
  {
    name: "fortune", usage: "fortune [-n jumlah]", desc: "ramalan developer",
    options: [["-n", "berapa ramalan", "jumlah"]],
    run: (io) => {
      const n = count(io, "-n", 1);
      if (n === null) return { err: "fortune: jumlah tidak valid" };
      return { out: Array.from({ length: Math.min(n, 20) }, () => FORTUNES[Math.floor(Math.random() * FORTUNES.length)]).join("\n") };
    },
  },
  {
    name: "matrix", usage: "matrix [-n baris] [-w lebar]", desc: "iseng",
    options: [["-n", "jumlah baris", "baris"], ["-w", "jumlah karakter per baris", "lebar"]],
    run: (io) => {
      const rows = count(io, "-n", 10);
      const width = count(io, "-w", 36);
      if (rows === null || width === null) return { err: "matrix: angka tidak valid" };
      return { out: Array.from({ length: Math.min(rows, 100) }, () => Array.from({ length: Math.min(width, 200) }, () => "01アイウエオ "[Math.floor(Math.random() * 8)]).join("")).join("\n") };
    },
  },
];
