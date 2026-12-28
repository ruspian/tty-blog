"use client";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { saveFile } from "@/app/files";

type Props = { slug: string; readOnly?: boolean; initial: string; onClose: (saved: boolean) => void };

export default function Nano({ slug, initial, readOnly = false, onClose }: Props) {
  const [text, setText] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [status, setStatus] = useState("");
  const [discard, setDiscard] = useState(false);
  const [changed, setChanged] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const clipboard = useRef("");
  const dirty = text !== saved;

  // Jangan sampai tulisan hilang karena tab tertutup.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const update = (next: string, cursor?: number) => {
    setText(next);
    setDiscard(false);
    setStatus("");
    if (cursor !== undefined) requestAnimationFrame(() => area.current?.setSelectionRange(cursor, cursor));
  };
  const write = async () => {
    if (readOnly) return setStatus("Mode hanya baca");
    setStatus("Menyimpan...");
    try {
      const res = await saveFile(slug, text);
      if (res.ok) { setSaved(text); setChanged(true); }
      setStatus(res.ok ? "Tersimpan" : res.error);
    } catch { setStatus("Gagal menyimpan, coba lagi"); }
  };
  const exit = () => {
    if (dirty && !discard) { setDiscard(true); return setStatus("Belum disimpan. Tekan ^X sekali lagi untuk buang."); }
    onClose(changed);
  };

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    const { selectionStart: from, selectionEnd: to } = e.currentTarget;
    if (e.key === "Tab" && !e.shiftKey) {
      e.preventDefault();
      return update(`${text.slice(0, from)}  ${text.slice(to)}`, from + 2);
    }
    if (!e.ctrlKey && !e.metaKey) return;
    const k = e.key.toLowerCase();
    if (k === "o" || k === "s") { e.preventDefault(); void write(); }
    // Ada teks terpilih (atau Cmd+X): biarkan browser melakukan cut.
    else if (k === "x" && e.ctrlKey && from === to) { e.preventDefault(); exit(); }
    else if (k === "k" && e.ctrlKey && !readOnly) {
      e.preventDefault();
      const start = text.lastIndexOf("\n", from - 1) + 1;
      const newline = text.indexOf("\n", from);
      const end = newline < 0 ? text.length : newline + 1;
      clipboard.current = text.slice(start, end);
      update(text.slice(0, start) + text.slice(end), start);
    } else if (k === "u" && e.ctrlKey && !readOnly) {
      e.preventDefault();
      update(text.slice(0, from) + clipboard.current + text.slice(to), from + clipboard.current.length);
    }
  };

  return (
    <div className="screen z-20 flex flex-col bg-bg">
      <div className="bg-fg px-4 text-bg">GNU nano (tty) : {slug}{dirty ? " *" : ""}{readOnly ? " [hanya baca]" : ""}</div>
      <textarea ref={area} autoFocus spellCheck={false} aria-label={slug} value={text} readOnly={readOnly}
        onChange={(e) => update(e.target.value)} onKeyDown={onKey}
        className="min-h-0 flex-1 resize-none bg-transparent p-4 outline-none" />
      <p className="px-4 text-yellow" role="status">{status}</p>
      <div className="flex flex-wrap gap-6 bg-panel px-4 py-2">
        <button type="button" onClick={() => void write()}>^O Simpan</button>
        <button type="button" onClick={exit}>^X Keluar</button>
        <span className="text-dim">^K potong baris · ^U tempel</span>
      </div>
    </div>
  );
}
