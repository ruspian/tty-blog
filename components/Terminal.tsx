"use client";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { getCatalog, readDoc, sendMail, type Item } from "@/app/actions";
import { isAdmin, login, logout, remove, save, type Result } from "@/app/admin";
import { openFile, touch } from "@/app/files";
import Nano from "./Nano";
import { Doc, Help, Listing, Tree, Usage } from "./Output";
import { runExtra, applyTheme, EXTRA } from "./extra";
import Neofetch from "./Neofetch";
import { WHOAMI } from "@/lib/profile";

const COMMANDS = ["ls", "cat", "cd", "whoami", "mail", "help", "sound", "crt", "clear", "man", "pwd", "history", "login", "logout", "rm", "nano", "touch", "neofetch", "tree", "echo", ...EXTRA, "date", "uname"];
type Entry = { id: number; node: ReactNode };
type Draft =
  | { kind: "mail"; email: string; subject?: string; body: string[] }
  | { kind: "new"; slug: string; title?: string; tags?: string[]; body: string[] }
  | { kind: "login" }
  | { kind: "rm"; slug: string };
const ask = (d: Draft): string => d.kind === "login" ? "Kata sandi:" : d.kind === "rm" ? `rm ${d.slug}? [y/N]`
  : d.kind === "mail" ? (d.subject === undefined ? "Subjek:" : ">")
  : d.title === undefined ? "Judul:" : d.tags === undefined ? "Tag (pisahkan spasi):" : ">";

export default function Terminal({ initial }: { initial: Item[] }) {
  const [admin, setAdmin] = useState(false);
  useEffect(() => { void isAdmin().then(setAdmin); }, []);
  const [items, setItems] = useState(initial);
  const [log, setLog] = useState<Entry[]>([{ id: 0, node: <p>Selamat datang. Ketik <b className="text-purple">help</b> untuk mulai.</p> }]);
  const [value, setValue] = useState("");
  const [caret, setCaret] = useState(0);
  const [cwd, setCwd] = useState("~");
  const [history, setHistory] = useState<string[]>([]);
  const [pos, setPos] = useState(0);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<{ slug: string; text: string } | null>(null);
  const [crt, setCrt] = useState(false);
  const [sound, setSound] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const audio = useRef<AudioContext | null>(null);
  const nextId = useRef(1);

  useEffect(() => {
    try { applyTheme(localStorage.getItem("theme") ?? "monokai"); setCrt(localStorage.getItem("crt") === "on"); setSound(localStorage.getItem("sound") === "on"); } catch {}
  }, []);
  useEffect(() => { end.current?.previousElementSibling?.scrollIntoView({ behavior: "smooth", block: "start" }); }, [log]);

  useEffect(() => {
    const open = () => {
      const slug = location.hash.slice(1);
      if (slug) void readDoc(slug).then((d) => { if (d) setLog((l) => [...l, { id: nextId.current++, node: <Doc source={d.markdown} /> }]); });
    };
    open(); window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);

  const print = (node: ReactNode) => setLog((l) => [...l, { id: nextId.current++, node }]);
  const fail = (text: string) => print(<p className="text-pink">{text}</p>);
  const set = (v: string) => { setValue(v); setCaret(v.length); };
  const tags = [...new Set(items.flatMap((i) => i.tags))];
  const visible = (all: Item[]) => cwd === "~" ? all : cwd === "projects" ? all.filter((i) => i.kind === "project") : all.filter((i) => i.tags.includes(cwd));
  const prompt = draft ? ask(draft) : `${admin ? "root" : "guest"}@terminal:${cwd}${admin ? "#" : "$"}`;

  const candidates = (): string[] => {
    const [cmd, arg] = value.split(" ");
    if (arg === undefined) return COMMANDS.filter((c) => admin || !["logout", "new", "rm", "nano", "touch", "publish", "unpublish", "inbox"].includes(c));
    const args = cmd === "nano" || cmd === "cat" || cmd === "rm" ? items.map((i) => i.slug) : cmd === "cd" ? ["~", "projects", ...tags] : cmd === "sound" || cmd === "crt" ? ["on", "off"] : [];
    return args.map((a) => `${cmd} ${a}`);
  };
  const matches = value && !draft ? candidates().filter((c) => c.startsWith(value) && c !== value) : [];
  const ghost = caret === value.length ? (matches[0]?.slice(value.length) ?? "") : "";

  const shown = draft?.kind === "login" ? "*".repeat(value.length) : value;

  const click = () => {
    if (!sound) return;
    const ctx = (audio.current ??= new AudioContext());
    void ctx.resume();
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = "square"; osc.frequency.value = 180 + Math.random() * 60;
    gain.gain.setValueAtTime(0.025, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.03);
    osc.connect(gain).connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime + 0.03);
  };

  const report = (res: Result, done: string) => { if (res.ok) print(<p className="text-green">{done}</p>); else fail(res.error); };

  const compose = async (d: Draft, line: string) => {
    if (d.kind === "login") { setDraft(null); const res = await login(line); setAdmin(res.ok); setItems(await getCatalog()); return report(res, "Berhasil masuk. Coba: nano halo.md"); }
    if (d.kind === "rm") {
      setDraft(null);
      if (line.toLowerCase() !== "y") return print(<p className="text-dim">dibatalkan</p>);
      report(await remove(d.slug), `${d.slug} dihapus`);
      return setItems(await getCatalog());
    }
    if (d.kind === "mail" && d.subject === undefined) return setDraft({ ...d, subject: line });
    if (d.kind === "new" && d.title === undefined) return setDraft({ ...d, title: line });
    if (d.kind === "new" && d.tags === undefined) return setDraft({ ...d, tags: line.toLowerCase().split(/\s+/).filter(Boolean) });
    if (line !== ".") return setDraft({ ...d, body: [...d.body, line] });
    const body = d.body.join("\n");
    if (d.kind === "mail") {
      const res = await sendMail({ email: d.email, subject: d.subject, body });
      if (res.ok) setDraft(null);
      return report(res, "Pesan tersimpan. Terima kasih.");
    }
    const res = await save({ slug: d.slug, title: d.title, tags: d.tags, body });
    if (res.ok) { setDraft(null); setItems(await getCatalog()); }
    report(res, `${d.slug} disimpan`);
  };

  const run = async (line: string) => {
    const [cmd = "", ...rest] = line.trim().split(/\s+/);
    const flags = rest.filter((w) => w.startsWith("-"));
    const arg = rest.find((w) => !w.startsWith("-")) ?? "";
    if (COMMANDS.includes(cmd) && (flags.includes("--help") || flags.includes("-h"))) return print(<Usage name={cmd} />);
    switch (cmd) {
      case "": return;
      case "help": case "man": return print(<Help admin={admin} />);
      case "ls": { const all = await getCatalog(); setItems(all); return print(<Listing items={visible(all)} long={flags.some((f) => f.includes("l"))} />); }
      case "cat": { const doc = await readDoc(arg); return doc ? print(<Doc source={doc.markdown} />) : fail(`cat: ${arg || "?"}: berkas tidak ditemukan`); }
      case "cd": {
        const to = ["", "~", ".."].includes(arg) ? "~" : arg.replace(/^#|\/$/g, "");
        return to === "~" || to === "projects" || tags.includes(to) ? setCwd(to) : fail(`cd: ${arg}: topik tidak ditemukan`);
      }
      case "whoami": return print(<Doc source={WHOAMI} />);
      case "neofetch": return print(<Neofetch posts={items.filter((i) => i.kind === "post").length} projects={items.filter((i) => i.kind === "project").length} />);
      case "tree": return print(<Tree items={visible(items)} />);
      case "echo": return print(<p>{rest.join(" ")}</p>);
      case "date": return print(<p>{new Date().toLocaleString("id-ID", { dateStyle: "full", timeStyle: "medium" })}</p>);
      case "uname": return print(<p>{flags.includes("-a") ? "Terminal terminal 1.0 web monokai x86_64" : "Terminal"}</p>);
      case "mail":
        if (!/^\S+@\S+\.\S+$/.test(arg)) return fail("cara pakai: mail <email-kamu>");
        setDraft({ kind: "mail", email: arg, body: [] });
        return print(<p className="text-dim">Ketik subjek, lalu isi pesan. Baris berisi "." saja untuk mengirim. Ctrl+C untuk batal.</p>);
      case "sound": case "crt": {
        if (arg !== "on" && arg !== "off") return fail(`cara pakai: ${cmd} on|off`);
        (cmd === "crt" ? setCrt : setSound)(arg === "on");
        try { localStorage.setItem(cmd, arg); } catch {}
        return print(<p className="text-green">{cmd} {arg}</p>);
      }
      case "pwd": return print(<p>{admin ? "/root" : "/home/guest"}/{cwd === "~" ? "" : cwd}</p>);
      case "history": return print(<pre>{[...history, line].map((h, i) => `${i + 1}  ${h}`).join("\n")}</pre>);
      case "login": return setDraft({ kind: "login" });
      case "logout": await logout(); setAdmin(false); setItems(await getCatalog()); return print(<p className="text-dim">sudah keluar</p>);
      case "rm": return arg ? setDraft({ kind: "rm", slug: arg }) : fail("cara pakai: rm <slug>");
      case "nano": {
        if (!arg) return fail("cara pakai: nano <file>");
        const res = await openFile(arg);
        return res.ok ? setEditing({ slug: arg, text: res.text }) : fail(res.error);
      }
      case "touch": {
        const res = await touch(arg);
        if (!res.ok) return fail(res.error);
        return setItems(await getCatalog());
      }
      case "clear": return setLog([]);
      default: if (await runExtra(cmd, rest, items, print)) return; return fail(`${cmd}: perintah tidak ditemukan. coba help`);
    }
  };

  const submit = async () => {
    const line = value;
    set(""); setBusy(true);
    print(<p><span className="text-green">{prompt}</span> {draft?.kind === "login" ? "" : line}</p>);
    if (!draft && line.trim()) { setHistory((h) => [...h, line]); setPos(history.length + 1); }
    try { await (draft ? compose(draft, line) : run(line)); }
    catch { fail("Galat I/O: server atau database tidak bisa dihubungi. Jalankan lagi perintahnya."); }
    finally { setBusy(false); }
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    click();
    if (e.key === "Enter" && !busy && !e.nativeEvent.isComposing) void submit();
    else if (e.key === "Tab" && !e.shiftKey && matches[0]) {
      e.preventDefault();
      set(matches[0]);
      if (matches.length > 1) print(<p className="text-dim">{matches.join("   ")}</p>);
    } else if ((e.key === "ArrowUp" || e.key === "ArrowDown") && !draft) {
      e.preventDefault();
      const p = Math.max(0, Math.min(history.length, pos + (e.key === "ArrowUp" ? -1 : 1)));
      setPos(p); set(history[p] ?? "");
    } else if (e.ctrlKey && e.key === "c" && input.current?.selectionStart === input.current?.selectionEnd) {
      setDraft(null); set(""); print(<p className="text-dim">^C</p>);
    }
  };

  const closeEditor = (saved: boolean) => {
    setEditing(null);
    if (saved) void getCatalog().then(setItems);
    setTimeout(() => input.current?.focus());
  };

  return (
    <>
    {editing && <Nano slug={editing.slug} initial={editing.text} onClose={closeEditor} />}
    <main className={`flex h-dvh flex-col ${crt ? "crt" : ""}`} onClick={() => { if (!window.getSelection()?.toString()) input.current?.focus({ preventScroll: true }); }}>
      <div className="flex-1 overflow-y-auto p-4"><div className="space-y-2" role="log" aria-live="polite">
        {log.map((e) => <div key={e.id}>{e.node}</div>)}<div ref={end} />
      </div>
      <div className="flex gap-2 pt-2">
        <label htmlFor="tty" className="text-green">{prompt}</label>
        <div className="relative min-w-0 flex-1 whitespace-pre-wrap break-all">
          <div aria-hidden>
            {shown.slice(0, caret)}
            <span className="cursor">{shown[caret] ?? ghost[0] ?? " "}</span>
            {shown.slice(caret + 1)}
            <span className="ghost">{ghost.slice(1)}</span>
          </div>
          <input id="tty" type={draft?.kind === "login" ? "password" : "text"} ref={input} autoFocus autoComplete="off" autoCapitalize="none" spellCheck={false}
            className="absolute inset-0 w-full bg-transparent text-transparent caret-transparent outline-none"
            value={value}
            onChange={(e) => { setValue(e.target.value); setCaret(e.target.selectionStart ?? e.target.value.length); }}
            onSelect={(e) => setCaret(e.currentTarget.selectionStart ?? 0)} onKeyDown={onKey} />
        </div>
      </div>
      </div>
    </main>
    </>
  );
}
