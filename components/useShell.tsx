"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { getCatalog, readDoc } from "@/app/actions";
import { writeFile } from "@/app/files";
import { listFolders } from "@/app/fs";
import { complete, type Completion } from "@/lib/shell/complete";
import { expandHistory } from "@/lib/shell/parse";
import { parseFlags } from "@/lib/shell/flags";
import { runLine, type Host } from "@/lib/shell/run";
import { allDirs, autocd, jump } from "@/lib/shell/zsh";
import { createVfs, type Item } from "@/lib/shell/vfs";
import { PROFILE } from "@/lib/profile";
import { suggest } from "@/lib/shell/suggest";
import Boot from "./Boot";
import { COMMANDS } from "./commands";
import { synopsis } from "./commands/manual";
import type { Ctx, Result } from "./commands/types";
import { Doc } from "./Output";
import { applyTheme } from "./theme";
import { isPromptTheme, Prompt, type PromptTheme } from "./Prompt";

export type Initial = { items: Item[]; folders: string[]; admin: boolean };
type Line = { id: number; node: ReactNode };
type Question = { prompt: string; secret: boolean };

const store = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch {} };

export function useShell(initial: Initial) {
  const [log, setLog] = useState<Line[]>([{ id: 0, node: <Boot /> }]);
  const [question, setQuestion] = useState<Question | null>(null);
  const [busy, setBusy] = useState(false);
  const [pager, setPager] = useState<{ text: string; numbers?: boolean; chop?: boolean } | null>(null);
  const [editing, setEditing] = useState<{ slug: string; text: string; readOnly: boolean } | null>(null);
  const [crt, setCrt] = useState(false);
  const [sound, setSound] = useState(false);
  const [admin, setAdmin] = useState(initial.admin);
  const [cwd, setCwd] = useState("");
  const [theme, setTheme] = useState<PromptTheme>("robbyrussell");
  const visits = useRef<Record<string, number>>({});
  const [, setVersion] = useState(0);

  // Ref, bukan state: rangkaian "cd x && ls" harus langsung melihat perubahan.
  const fs = useRef({ items: initial.items, folders: initial.folders, vfs: createVfs(initial.items, initial.folders) });
  const session = useRef({ admin: initial.admin, cwd: "", previous: "" });
  const history = useRef<string[]>([]);
  const aliases = useRef(new Map([["ll", "ls -l"], ["la", "ls -la"]]));
  const answer = useRef<((v: string | null) => void) | null>(null);
  const status = useRef({ code: 0 });
  const nextId = useRef(1);

  const print = (node: ReactNode) => { const id = nextId.current++; setLog((l) => [...l, { id, node }]); };
  const show = (r: Result) => {
    if (r.err) print(<p className="whitespace-pre-wrap text-pink">{r.err}</p>);
    if (r.node !== undefined) print(r.node);
    else if (r.out !== undefined) print(<pre className="whitespace-pre-wrap">{r.out}</pre>);
  };

  const refresh = async () => {
    const [items, folders] = await Promise.all([getCatalog(), listFolders()]);
    fs.current = { items, folders, vfs: createVfs(items, folders) };
    if (!fs.current.vfs.isDir(session.current.cwd)) { session.current.cwd = ""; setCwd(""); }
    setVersion((v) => v + 1);
  };

  const exec: Ctx["exec"] = async (argv, stdin, piped) => {
    const [name = "", ...args] = argv;
    const command = COMMANDS.get(name);
    if (!command) {
      const dir = args.length || piped ? null : autocd(name, fs.current.vfs, session.current.cwd);
      if (dir !== null) { ctx.cd(dir); return {}; }
      const near = suggest(name, [...COMMANDS.keys()]);
      return { err: `${name}: perintah tidak ditemukan. ${near ? `maksud kamu "${near}"?` : "coba help"}`, code: 127 };
    }
    if (args.includes("--help")) return { out: synopsis(command) };
    const parsed = command.raw ? { flags: new Set<string>(), values: new Map<string, string>(), args } : parseFlags(args, command.options ?? [], command.numeric);
    if ("error" in parsed) return { err: `${name}: ${parsed.error}\nCoba 'man ${name}' untuk daftar flag.`, code: 2 };
    try {
      return await command.run({ ...parsed, stdin, piped, ctx });
    } catch {
      return { err: `${name}: server atau database tidak bisa dihubungi` };
    }
  };

  const ctx: Ctx = {
    admin: () => session.current.admin,
    setAdmin: (v) => { session.current.admin = v; setAdmin(v); },
    cwd: () => session.current.cwd,
    previous: () => session.current.previous,
    cd: (path) => {
      session.current.previous = session.current.cwd;
      session.current.cwd = path;
      setCwd(path);
      if (path) { visits.current[path] = (visits.current[path] ?? 0) + 1; store("visits", JSON.stringify(visits.current)); }
    },
    jump: (query) => jump(query, allDirs(fs.current.vfs), visits.current),
    visits: () => visits.current,
    forgetVisit: (path) => { delete visits.current[path]; store("visits", JSON.stringify(visits.current)); },
    promptTheme: (name) => {
      if (!isPromptTheme(name)) return false;
      setTheme(name);
      store("zsh-theme", name);
      return true;
    },
    vfs: () => fs.current.vfs,
    refresh,
    ask: (prompt, secret = false) => new Promise((resolve) => { answer.current = resolve; setQuestion({ prompt, secret }); }),
    print,
    clear: () => setLog([]),
    edit: (slug, text, readOnly = false) => setEditing({ slug, text, readOnly }),
    page: (text, view) => setPager({ text, ...view }),
    history: () => history.current,
    clearHistory: () => { history.current = []; store("history", "[]"); },
    deleteHistory: (n) => {
      if (n < 1 || n > history.current.length) return false;
      history.current = history.current.filter((_, i) => i !== n - 1);
      store("history", JSON.stringify(history.current));
      return true;
    },
    aliases: aliases.current,
    commands: () => COMMANDS,
    setPref: (name, on) => { (name === "crt" ? setCrt : setSound)(on); store(name, on ? "on" : "off"); },
    exec,
  };

  const host: Host<ReactNode> = {
    aliases: aliases.current,
    vfs: () => fs.current.vfs,
    cwd: () => session.current.cwd,
    env: () => ({ USER: session.current.admin ? "root" : "guest", HOME: "~", PWD: `~/${session.current.cwd}`, HOSTNAME: PROFILE.host, SHELL: "/bin/tty-sh" }),
    status: status.current,
    exec,
    redirect: async (target, text, append) => {
      if (!session.current.admin) return { err: `${target}: akses ditolak` };
      const res = await writeFile(fs.current.vfs.locate(session.current.cwd, target), text, append);
      if (!res.ok) return { err: `${target}: ${res.error}` };
      await refresh();
      return {};
    },
    show,
  };

  const reply = (value: string | null) => {
    const resolve = answer.current;
    answer.current = null;
    setQuestion(null);
    resolve?.(value);
  };

  const dirty = admin && fs.current.items.some((item) => item.draft);
  const prompt: ReactNode = question
    ? <span className="text-green">{question.prompt}</span>
    : <Prompt theme={theme} admin={admin} cwd={cwd} failed={status.current.code !== 0} dirty={dirty} />;
  const echo = (text: string) => print(<p className="whitespace-pre-wrap break-all">{prompt} {text}</p>);

  const submit = async (value: string) => {
    if (question) {
      echo(question.secret ? "" : value);
      return reply(value);
    }
    if (busy) return;
    echo(value);
    if (!value.trim()) return;
    const expanded = expandHistory(value, history.current);
    if ("error" in expanded) return show({ err: expanded.error });
    if (expanded.line !== value) print(<p className="text-dim">{expanded.line}</p>);
    history.current = [...history.current, expanded.line].slice(-500);
    store("history", JSON.stringify(history.current));
    setBusy(true);
    try { await runLine(expanded.line, host); }
    catch { show({ err: "Galat I/O: server atau database tidak bisa dihubungi. Jalankan lagi perintahnya." }); }
    finally { setBusy(false); }
  };

  /** Ctrl+C */
  const interrupt = (value: string) => {
    echo(`${question?.secret ? "" : value}^C`);
    status.current.code = 130;
    if (question) reply(null);
  };

  const tab = (value: string, cursor: number): Completion =>
    complete(value, cursor, { specs: COMMANDS, aliases: aliases.current, vfs: fs.current.vfs, cwd: session.current.cwd });

  useEffect(() => {
    try {
      applyTheme(localStorage.getItem("theme") ?? "monokai");
      setCrt(localStorage.getItem("crt") === "on");
      setSound(localStorage.getItem("sound") === "on");
      const style = localStorage.getItem("zsh-theme") ?? "";
      if (isPromptTheme(style)) setTheme(style);
      const counted: unknown = JSON.parse(localStorage.getItem("visits") ?? "{}");
      if (counted && typeof counted === "object") visits.current = Object.fromEntries(Object.entries(counted).filter((x): x is [string, number] => typeof x[1] === "number"));
      const saved: unknown = JSON.parse(localStorage.getItem("history") ?? "[]");
      if (Array.isArray(saved)) history.current = saved.filter((x): x is string => typeof x === "string");
    } catch {}
    const open = () => {
      const slug = decodeURIComponent(location.hash.slice(1));
      if (slug) void readDoc(slug, true).then((doc) => { if (doc) print(<Doc doc={doc} />); });
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);

  return {
    log, prompt, question, busy, crt, sound, pager, editing, history,
    submit, interrupt, tab, clear: ctx.clear,
    isCommand: (name: string) => COMMANDS.has(name) || aliases.current.has(name) || autocd(name, fs.current.vfs, session.current.cwd) !== null,
    exit: () => submit("exit"),
    closePager: () => setPager(null),
    closeEditor: (saved: boolean) => { setEditing(null); if (saved) void refresh(); },
  };
}
