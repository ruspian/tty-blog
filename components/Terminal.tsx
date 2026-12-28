"use client";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import Less from "./Less";
import Nano from "./Nano";
import { useShell, type Initial } from "./useShell";
import type { Choice } from "@/lib/shell/complete";
import { highlight, matching, suggestion } from "@/lib/shell/zsh";

type Search = { query: string; index: number };
type Menu = { options: string[]; hints?: (string | undefined)[]; index: number; original: Choice; choose: (i: number) => Choice };

export default function Terminal({ initial }: { initial: Initial }) {
  const shell = useShell(initial);
  const [value, setValue] = useState("");
  const [caret, setCaret] = useState(0);
  const [search, setSearch] = useState<Search | null>(null);
  const [menu, setMenu] = useState<Menu | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const audio = useRef<AudioContext | null>(null);
  const recall = useRef({ index: -1, draft: "", list: [] as string[] });
  const kill = useRef("");

  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [shell.log, shell.busy, shell.question, value, menu]);

  // Ctrl+W tidak bisa dicegat (browser menutup tab), jadi minta konfirmasi kalau baris masih terisi.
  useEffect(() => {
    if (!value) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [value]);

  // Di iOS keyboard menutupi halaman tanpa mengubah tingginya, jadi ukur area yang terlihat.
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return undefined;
    const fit = () => {
      const root = document.documentElement.style;
      // Saat di-zoom cubit, biarkan tata letak normal.
      if (view.scale > 1.01) return ["--vvh", "--vvt"].forEach((v) => root.removeProperty(v));
      root.setProperty("--vvh", `${view.height}px`);
      root.setProperty("--vvt", `${view.offsetTop}px`);
      end.current?.scrollIntoView({ block: "nearest" });
    };
    fit();
    view.addEventListener("resize", fit);
    view.addEventListener("scroll", fit);
    return () => { view.removeEventListener("resize", fit); view.removeEventListener("scroll", fit); };
  }, []);

  const set = (v: string, cursor = v.length) => {
    setValue(v);
    setCaret(cursor);
    requestAnimationFrame(() => input.current?.setSelectionRange(cursor, cursor));
  };
  const reset = () => { recall.current = { index: -1, draft: "", list: [] }; setSearch(null); setMenu(null); };
  const focus = () => setTimeout(() => input.current?.focus());

  const enter = () => {
    const line = value;
    if (shell.busy && !shell.question) return;
    set("");
    reset();
    void shell.submit(line);
  };
  const tab = (step: 1 | -1 = 1) => {
    if (shell.question) return;
    if (menu) {
      const n = menu.options.length;
      const index = menu.index < 0 ? (step > 0 ? 0 : n - 1) : (menu.index + step + n) % n;
      const choice = menu.choose(index);
      setMenu({ ...menu, index });
      return set(choice.line, choice.cursor);
    }
    const cursor = input.current?.selectionStart ?? value.length;
    const done = shell.tab(value, cursor);
    if (done.choose) setMenu({ options: done.options, hints: done.hints, index: -1, original: { line: value, cursor }, choose: done.choose });
    else set(done.line, done.cursor);
  };
  /** Panah atas/bawah hanya melewati riwayat yang berawalan sama dengan yang sudah diketik. */
  const browse = (step: -1 | 1) => {
    if (shell.question) return;
    setMenu(null);
    const r = recall.current;
    if (r.index < 0) {
      r.draft = value;
      r.list = matching(value, shell.history.current);
      r.index = r.list.length;
    }
    r.index = Math.max(0, Math.min(r.list.length, r.index + step));
    set(r.list[r.index] ?? r.draft);
  };
  const interrupt = () => { shell.interrupt(value); set(""); reset(); };

  /** Ctrl+R: cari mundur di riwayat */
  const find = (query: string, from: number) => {
    const all = shell.history.current;
    for (let i = Math.min(from, all.length - 1); i >= 0; i--) {
      if (all[i]?.includes(query)) { setSearch({ query, index: i }); return set(all[i] ?? ""); }
    }
    setSearch({ query, index: from });
  };

  const hint = !menu && !search && !shell.question && caret === value.length ? suggestion(value, shell.history.current) : "";
  const accept = () => { if (hint) set(value + hint); return !!hint; };

  const control = (key: string, at: number): boolean => {
    switch (key) {
      case "l": shell.clear(); return true;
      case "a": set(value, 0); return true;
      case "e": if (!accept()) set(value); return true;
      case "u": kill.current = value.slice(0, at); set(value.slice(at), 0); return true;
      case "k": kill.current = value.slice(at); set(value.slice(0, at), at); return true;
      case "w": {
        const head = value.slice(0, at).replace(/\S+\s*$/, "");
        kill.current = value.slice(head.length, at);
        set(head + value.slice(at), head.length);
        return true;
      }
      case "y": set(value.slice(0, at) + kill.current + value.slice(at), at + kill.current.length); return true;
      case "p": browse(-1); return true;
      case "n": browse(1); return true;
      case "f": if (!accept()) set(value, Math.min(value.length, at + 1)); return true;
      case "b": set(value, Math.max(0, at - 1)); return true;
      case "h": if (at) set(value.slice(0, at - 1) + value.slice(at), at - 1); return true;
      case "d":
        if (value) set(value.slice(0, at) + value.slice(at + 1), at);
        else if (shell.question) interrupt();
        else void shell.exit();
        return true;
      case "r":
        if (!shell.question) find(search?.query ?? value, search ? search.index - 1 : shell.history.current.length - 1);
        return true;
      default: return false;
    }
  };

  const click = () => {
    if (!shell.sound) return;
    const ctx = (audio.current ??= new AudioContext());
    void ctx.resume();
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = "square"; osc.frequency.value = 180 + Math.random() * 60;
    gain.gain.setValueAtTime(0.025, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.03);
    osc.connect(gain).connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime + 0.03);
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    click();
    const at = e.currentTarget.selectionStart ?? value.length;
    const key = e.key.toLowerCase();
    if (e.ctrlKey && !e.altKey && !e.metaKey) {
      // Ctrl+C tetap menyalin kalau ada teks terpilih.
      if (key === "c") {
        if (at === e.currentTarget.selectionEnd && !window.getSelection()?.toString()) { e.preventDefault(); interrupt(); }
      } else if (control(key, at)) e.preventDefault();
      return;
    }
    if (search && (e.key === "Escape" || e.key.startsWith("Arrow"))) setSearch(null);
    if (e.key === "Tab") {
      // Shift+Tab hanya dipakai saat menu terbuka, selebihnya tetap untuk pindah fokus.
      if (!e.shiftKey || menu) { e.preventDefault(); setSearch(null); tab(e.shiftKey ? -1 : 1); }
      return;
    }
    if (menu && e.key !== "Shift") {
      setMenu(null);
      if (e.key === "Escape") return set(menu.original.line, menu.original.cursor);
      // Enter pertama hanya memilih, seperti menu zsh.
      if (e.key === "Enter" && menu.index >= 0) return e.preventDefault();
    }
    if (e.key === "Enter" && !e.nativeEvent.isComposing) enter();
    else if ((e.key === "ArrowRight" || e.key === "End") && !e.shiftKey && at === value.length) { if (accept()) e.preventDefault(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); browse(-1); }
    else if (e.key === "ArrowDown") { e.preventDefault(); browse(1); }
  };

  const atEnd = caret === value.length && !!value && !shell.question && !search && !menu;
  const preview = atEnd && !hint ? shell.tab(value, caret) : null;
  const ghost = hint || (preview && preview.line.startsWith(value) ? preview.line.slice(value.length).trimEnd() : "");
  const secret = !!shell.question?.secret;
  const shown = secret ? "" : value;
  const kinds = shell.question || search ? [] : highlight(shown, shell.isCommand);

  /** Gabungkan karakter berurutan yang warnanya sama. */
  const paint = (from: number, to: number) => {
    const spans: { kind: string; text: string; at: number }[] = [];
    for (let i = from; i < to; i++) {
      const kind = kinds[i] ?? "";
      const last = spans.at(-1);
      if (last && last.kind === kind) last.text += shown.charAt(i);
      else spans.push({ kind, text: shown.charAt(i), at: i });
    }
    return spans.map((p) => <span key={p.at} className={p.kind ? `hl-${p.kind}` : undefined}>{p.text}</span>);
  };

  return (
    <>
    {shell.editing && <Nano slug={shell.editing.slug} initial={shell.editing.text} readOnly={shell.editing.readOnly} onClose={(saved) => { shell.closeEditor(saved); focus(); }} />}
    {shell.pager !== null && <Less {...shell.pager} onClose={() => { shell.closePager(); focus(); }} />}
    <main className={`screen flex flex-col ${shell.crt ? "crt" : ""}`} onClick={() => { if (!window.getSelection()?.toString()) input.current?.focus({ preventScroll: true }); }}>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <div role="log" aria-live="polite">
          {shell.log.map((l) => <div key={l.id}>{l.node}</div>)}
        </div>
        <div className="flex gap-[1ch]">
          <label htmlFor="tty" className="whitespace-pre">{shell.busy && !shell.question ? "" : search ? <span className="text-green">(reverse-i-search)'{search.query}':</span> : shell.prompt}</label>
          <div className="relative min-w-0 flex-1 whitespace-pre-wrap break-all">
            <div aria-hidden>
              {paint(0, caret)}
              <span className="cursor">{shown[caret] ?? ghost[0] ?? " "}</span>
              {paint(caret + 1, shown.length)}
              <span className="ghost">{ghost.slice(1)}</span>
            </div>
            <input id="tty" type={secret ? "password" : "text"} ref={input} autoFocus autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="send"
              className="absolute inset-0 w-full bg-transparent text-transparent caret-transparent outline-none"
              value={value}
              onChange={(e) => {
                const v = e.target.value;
                setMenu(null);
                recall.current.index = -1;
                if (search) return find(v.startsWith(value) ? search.query + v.slice(value.length) : search.query.slice(0, -1), shell.history.current.length - 1);
                setValue(v);
                setCaret(e.target.selectionStart ?? v.length);
              }}
              onSelect={(e) => setCaret(e.currentTarget.selectionStart ?? 0)} onKeyDown={onKey} />
          </div>
        </div>
        {menu && (
          <ul aria-label="pilihan Tab" className={menu.hints ? "" : "flex flex-wrap gap-x-6"}>
            {menu.options.map((o, i) => (
              <li key={o} className={menu.hints ? "grid grid-cols-[14ch_1fr] gap-x-2" : ""}>
                <span className={i === menu.index ? "bg-fg text-bg" : "text-cyan"}>{o}</span>
                {menu.hints && <span className="text-dim">{menu.hints[i]}</span>}
              </li>
            ))}
          </ul>
        )}
        <div ref={end} />
      </div>
      {/* Keyboard HP tidak punya Tab, panah, atau Ctrl. */}
      <div className="keys shrink-0 gap-2 bg-panel p-2">
        {([["Tab", () => tab()], ["→", () => { accept(); }], ["↑", () => browse(-1)], ["↓", () => browse(1)], ["^C", interrupt]] as const).map(([name, action]) => (
          <button key={name} type="button" className="flex-1 border border-dim py-2" onPointerDown={(e) => e.preventDefault()} onClick={(e) => { e.stopPropagation(); action(); input.current?.focus(); }}>{name}</button>
        ))}
      </div>
    </main>
    </>
  );
}
