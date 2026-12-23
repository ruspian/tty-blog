"use client";
import { useState, type KeyboardEvent } from "react";
import { saveFile } from "@/app/files";

type Props = { slug: string; initial: string; onClose: (saved: boolean) => void };

export default function Nano({ slug, initial, onClose }: Props) {
  const [text, setText] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [status, setStatus] = useState("");
  const [discard, setDiscard] = useState(false);
  const [changed, setChanged] = useState(false);

  const write = async () => {
    setStatus("Menyimpan...");
    try {
      const res = await saveFile(slug, text);
      if (res.ok) { setSaved(text); setChanged(true); }
      setStatus(res.ok ? "Tersimpan" : res.error);
    } catch { setStatus("Gagal menyimpan, coba lagi"); }
  };
  const exit = () => {
    if (text !== saved && !discard) { setDiscard(true); return setStatus("Belum disimpan. Tekan ^X sekali lagi untuk buang."); }
    onClose(changed);
  };
  const onKey = (e: KeyboardEvent) => {
    if (!e.ctrlKey && !e.metaKey) return;
    const k = e.key.toLowerCase();
    if (k === "o" || k === "s") { e.preventDefault(); void write(); }
    if (k === "x") { e.preventDefault(); exit(); }
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col bg-bg" onKeyDown={onKey}>
      <div className="bg-fg px-4 text-bg">GNU nano (tty) : {slug}{text !== saved ? " *" : ""}</div>
      <textarea autoFocus spellCheck={false} aria-label={slug} value={text}
        onChange={(e) => { setText(e.target.value); setDiscard(false); setStatus(""); }}
        className="flex-1 resize-none bg-transparent p-4 outline-none" />
      <p className="px-4 text-yellow" role="status">{status}</p>
      <div className="flex gap-6 bg-panel px-4 py-2">
        <button type="button" onClick={() => void write()}>^O Simpan</button>
        <button type="button" onClick={exit}>^X Keluar</button>
      </div>
    </div>
  );
}
