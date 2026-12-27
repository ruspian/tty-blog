import { formatDate, PROFILE, SITE } from "@/lib/profile";
import { applyTheme, THEME_NAMES } from "../theme";
import { PROMPT_THEMES } from "../Prompt";
import { Help } from "../Output";
import { options } from "./util";
import type { Command, Io } from "./types";

const FORTUNES = ["Bug hari ini adalah fitur besok.", "Commit kecil, tidur nyenyak.", "Selalu baca pesan errornya dulu.", "Backup dulu, baru berani."];

const toggle = (name: "crt" | "sound", desc: string): Command => ({
  name, desc, usage: `${name} on|off`, complete: ["on", "off"],
  run: (io: Io) => {
    const [arg] = io.args;
    if (arg !== "on" && arg !== "off") return { err: `cara pakai: ${name} on|off` };
    io.ctx.setPref(name, arg === "on");
    return { out: `${name} ${arg}` };
  },
});

export const SYSTEM: Command[] = [
  {
    name: "help", usage: "help", desc: "daftar perintah",
    run: (io) => {
      const list = [...io.ctx.commands().values()].filter((c) => !c.hidden && (!c.admin || io.ctx.admin()));
      return { out: list.map((c) => `${c.usage.padEnd(34)} ${c.desc}`).join("\n"), node: <Help commands={list} /> };
    },
  },
  {
    name: "man", usage: "man <perintah>", desc: "panduan satu perintah", complete: "command",
    run: (io) => {
      const [name] = io.args;
      if (!name) return { err: "Mau panduan apa? Contoh: man ls" };
      const c = io.ctx.commands().get(name);
      return c ? { out: `NAMA\n    ${c.name} - ${c.desc}\n\nPEMAKAIAN\n    ${c.usage}${c.admin ? "\n\nKhusus admin." : ""}` } : { err: `tidak ada panduan untuk ${name}` };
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
    name: "type", usage: "type <perintah...>", desc: "jenis perintah", complete: "command",
    run: (io) => ({ out: io.args.map((n) => (io.ctx.aliases.has(n) ? `${n} adalah alias untuk \`${io.ctx.aliases.get(n)}'` : io.ctx.commands().has(n) ? `${n} adalah perintah bawaan` : `${n}: tidak ditemukan`)).join("\n") }),
  },
  {
    name: "history", usage: "history [-c] [n]", desc: "riwayat perintah (!!, !n, !awalan)", flags: ["-c"],
    run: (io) => {
      const { flags, rest } = options(io.args);
      if (flags.has("c")) { io.ctx.clearHistory(); return {}; }
      const all = io.ctx.history().map((h, i) => `${String(i + 1).padStart(5)}  ${h}`);
      return { out: all.slice(-(Number(rest[0]) || all.length)).join("\n") };
    },
  },
  {
    name: "alias", usage: "alias [nama=perintah]", desc: "nama pendek", complete: "command",
    run: (io) => {
      const spec = io.args.join(" ");
      const m = /^([\w.-]+)=(.+)$/.exec(spec);
      if (m) { io.ctx.aliases.set(m[1] ?? "", m[2] ?? ""); return {}; }
      const all = [...io.ctx.aliases].filter(([k]) => !spec || k === spec);
      return all.length || !spec ? { out: all.map(([k, v]) => `alias ${k}='${v}'`).join("\n") } : { err: `alias: ${spec}: tidak ditemukan` };
    },
  },
  {
    name: "unalias", usage: "unalias <nama...>", desc: "hapus alias", complete: "command",
    run: (io) => {
      const missing = io.args.filter((n) => !io.ctx.aliases.delete(n));
      return { err: missing.length ? `unalias: ${missing.join(" ")}: tidak ditemukan` : undefined };
    },
  },
  {
    name: "sudo", usage: "sudo <perintah>", desc: "coba saja", complete: "command",
    run: (io) => (io.ctx.admin() && io.args.length ? io.ctx.exec(io.args, io.stdin, io.piped) : { err: "Usaha yang bagus. Kejadian ini akan dilaporkan." }),
  },
  { name: "clear", usage: "clear", desc: "bersihkan layar (Ctrl+L)", run: (io) => { io.ctx.clear(); return {}; } },
  { name: "date", usage: "date", desc: "tanggal dan jam", run: () => ({ out: `${formatDate(new Date())} ${new Date().toLocaleTimeString("id-ID", { timeZone: SITE.timeZone })} WITA` }) },
  {
    name: "uname", usage: "uname [-asr]", desc: "info kernel", flags: ["-a", "-s", "-r"],
    run: (io) => {
      const { flags } = options(io.args);
      return { out: flags.has("a") ? `Terminal ${PROFILE.host} 1.0 web x86_64` : flags.has("r") ? "1.0" : "Terminal" };
    },
  },
  { name: "hostname", usage: "hostname", desc: "nama mesin", run: () => ({ out: PROFILE.host }) },
  { name: "true", usage: "true", desc: "selalu sukses", hidden: true, run: () => ({ code: 0 }) },
  { name: "false", usage: "false", desc: "selalu gagal", hidden: true, run: () => ({ code: 1 }) },
  {
    name: "theme", usage: `theme ${THEME_NAMES.join("|")}`, desc: "ganti warna", complete: THEME_NAMES,
    run: (io) => (applyTheme(io.args[0] ?? "") ? {} : { err: `cara pakai: theme ${THEME_NAMES.join("|")}` }),
  },
  {
    name: "zsh-theme", usage: `zsh-theme ${PROMPT_THEMES.join("|")}`, desc: "ganti gaya prompt", complete: PROMPT_THEMES,
    run: (io) => (io.ctx.promptTheme(io.args[0] ?? "") ? {} : { err: `cara pakai: zsh-theme ${PROMPT_THEMES.join("|")}` }),
  },
  toggle("sound", "suara ketikan"),
  toggle("crt", "efek garis CRT"),
  { name: "cowsay", usage: "cowsay [teks]", desc: "sapi bicara", run: (io) => ({ out: `< ${io.args.join(" ") || io.stdin || "moo"} >\n   \\  ^__^\n    \\ (oo)\\_______\n      (__)\\       )\\/\\\n          ||----w |\n          ||     ||` }) },
  { name: "fortune", usage: "fortune", desc: "ramalan developer", run: () => ({ out: FORTUNES[Math.floor(Math.random() * FORTUNES.length)] }) },
  { name: "matrix", usage: "matrix", desc: "iseng", run: () => ({ out: Array.from({ length: 10 }, () => Array.from({ length: 36 }, () => "01アイウエオ "[Math.floor(Math.random() * 8)]).join("")).join("\n") }) },
];
