"use client";
import { useEffect, useState, type CSSProperties } from "react";

const LINES = ["[  OK  ] Memuat kernel tty", "[  OK  ] Menyambung ke database", "[  OK  ] Memulai layanan blog"];

export default function Boot() {
  const [last, setLast] = useState("");
  useEffect(() => {
    try {
      setLast(localStorage.getItem("lastLogin") ?? "");
      localStorage.setItem("lastLogin", new Date().toLocaleString("id-ID"));
    } catch {}
  }, []);
  return (
    <div className="man">
      {LINES.map((l, i) => <p key={l} style={{ "--i": i * 4 } as CSSProperties} className="text-green">{l}</p>)}
      <p style={{ "--i": 12 } as CSSProperties}>{last && `Last login: ${last}. `}Ketik <b className="text-purple">help</b> untuk mulai.</p>
      <p style={{ "--i": 16 } as CSSProperties} className="text-orange">Admin server ini hilang. Ketik <b>misi</b> untuk mencarinya.</p>
    </div>
  );
}
