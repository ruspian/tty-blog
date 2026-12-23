"use client";

export default function Less({ text, onClose }: { text: string; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-20 flex flex-col bg-bg" onKeyDown={(e) => { if (e.key === "q" || e.key === "Escape") { e.preventDefault(); onClose(); } }}>
      <pre tabIndex={0} ref={(el) => el?.focus({ preventScroll: true })} className="flex-1 overflow-auto whitespace-pre-wrap p-4 outline-none">{text}</pre>
      <button type="button" onClick={onClose} className="bg-fg px-4 py-1 text-left text-bg">(END) tekan q untuk keluar · ↑↓ PgUp PgDn untuk gulir</button>
    </div>
  );
}
