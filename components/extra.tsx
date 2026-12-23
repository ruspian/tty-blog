import type { ReactNode } from "react";
import { grep, inbox, setDraft } from "@/app/extra";
import type { Item } from "@/app/actions";
import { Listing } from "./Output";

export const EXTRA = ["publish", "unpublish", "inbox", "theme", "cowsay", "fortune", "matrix", "sudo", "grep"];
const FORTUNES = ["Bug hari ini adalah fitur besok.", "Commit kecil, tidur nyenyak.", "Selalu baca pesan errornya dulu.", "Backup dulu, baru berani."];
const THEMES: Record<string, string[]> = {
  monokai: ["#2d2a2e", "#221f22", "#fcfcfa", "#a9dc76"],
  dracula: ["#282a36", "#1e1f29", "#f8f8f2", "#50fa7b"],
  gruvbox: ["#282828", "#1d2021", "#ebdbb2", "#b8bb26"],
};
export function applyTheme(name: string): boolean {
  const t = THEMES[name];
  if (!t) return false;
  ["bg", "panel", "fg", "green"].forEach((k, i) => document.documentElement.style.setProperty(`--color-${k}`, t[i] ?? ""));
  try { localStorage.setItem("theme", name); } catch {}
  return true;
}

export async function runExtra(cmd: string, args: string[], items: Item[], print: (n: ReactNode) => void): Promise<boolean> {
  if (!EXTRA.includes(cmd)) return false;
  const text = args.join(" ");
  const say = (s: string, c = "") => print(<pre className={`whitespace-pre-wrap ${c}`}>{s}</pre>);
  if (cmd === "publish" || cmd === "unpublish") {
    const r = await setDraft(text, cmd === "unpublish");
    say(r.ok ? `${text}: ${cmd} berhasil` : r.error, r.ok ? "text-green" : "text-pink");
  } else if (cmd === "inbox") {
    const m = await inbox();
    say(m === null ? "akses ditolak, login dulu" : m.join("\n\n") || "kotak masuk kosong", m === null ? "text-pink" : "");
  } else if (cmd === "grep") {
    const found = await grep(text);
    print(<Listing items={items.filter((i) => found.includes(i.slug))} long />);
  } else if (cmd === "theme") {
    if (!applyTheme(text)) say(`cara pakai: theme ${Object.keys(THEMES).join("|")}`, "text-pink");
  } else if (cmd === "cowsay") say(`< ${text || "moo"} >\n   \\  ^__^\n    \\ (oo)\\_______\n      (__)\\       )\\/\\\n          ||----w |\n          ||     ||`);
  else if (cmd === "fortune") say(FORTUNES[Math.floor(Math.random() * FORTUNES.length)] ?? "", "text-yellow");
  else if (cmd === "matrix") say(Array.from({ length: 10 }, () => Array.from({ length: 36 }, () => "01アイウエオ "[Math.floor(Math.random() * 8)]).join("")).join("\n"), "text-green");
  else say("Usaha yang bagus. Kejadian ini akan dilaporkan.", "text-pink");
  return true;
}
