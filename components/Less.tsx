"use client";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";

type Props = { text: string; numbers?: boolean; chop?: boolean; onClose: () => void };

export default function Less({ text, numbers = false, chop = false, onClose }: Props) {
  const view = useRef<HTMLPreElement>(null);
  const [query, setQuery] = useState("");
  const [typing, setTyping] = useState<string | null>(null);
  const rows = text.split("\n");

  useEffect(() => { view.current?.focus({ preventScroll: true }); }, []);

  const jump = (word: string, after: number) => {
    const all = [...(view.current?.querySelectorAll<HTMLElement>("[data-row]") ?? [])];
    const top = view.current?.scrollTop ?? 0;
    const match = (el: HTMLElement) => el.textContent?.toLowerCase().includes(word.toLowerCase());
    const next = all.find((el) => match(el) && el.offsetTop > top + after) ?? all.find(match);
    if (word && next) view.current?.scrollTo({ top: next.offsetTop });
  };

  const onKey = (e: KeyboardEvent) => {
    const el = view.current;
    if (!el || e.ctrlKey || e.metaKey) return;
    if (typing !== null) {
      e.preventDefault();
      if (e.key === "Enter") { setQuery(typing); setTyping(null); jump(typing, -1); }
      else if (e.key === "Escape") setTyping(null);
      else if (e.key === "Backspace") setTyping(typing.slice(0, -1));
      else if (e.key.length === 1) setTyping(typing + e.key);
      return;
    }
    const line = 22;
    const actions: Record<string, () => void> = {
      q: onClose, Escape: onClose,
      j: () => el.scrollBy({ top: line }), k: () => el.scrollBy({ top: -line }),
      " ": () => el.scrollBy({ top: el.clientHeight }), b: () => el.scrollBy({ top: -el.clientHeight }),
      g: () => el.scrollTo({ top: 0 }), G: () => el.scrollTo({ top: el.scrollHeight }),
      "/": () => setTyping(""), n: () => jump(query, 1),
    };
    const action = actions[e.key];
    if (action) { e.preventDefault(); action(); }
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col bg-bg" onKeyDown={onKey}>
      <pre ref={view} tabIndex={0} className={`relative flex-1 overflow-auto p-4 outline-none ${chop ? "whitespace-pre" : "whitespace-pre-wrap"}`}>
        {rows.map((r, i) => <div key={i} data-row className={query && r.toLowerCase().includes(query.toLowerCase()) ? "text-yellow" : ""}>{numbers && <span className="select-none text-dim">{String(i + 1).padStart(5)}  </span>}{r || " "}</div>)}
      </pre>
      <button type="button" onClick={onClose} className="bg-fg px-4 py-1 text-left text-bg">
        {typing !== null ? `/${typing}` : "(END) q keluar · j/k Space b g G gulir · / cari · n berikutnya"}
      </button>
    </div>
  );
}
