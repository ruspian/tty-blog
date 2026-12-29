import { answer, champions, claim, gameState, resetGame, type State } from "@/app/game";
import type { Command, Result } from "./types";

const OFF = { err: "misi belum diaktifkan di server ini" };
const shownHints = new Map<number, number>();

function briefing(s: State): string {
  const m = s.mission;
  if (!m) return `${s.ending}\n\nCatat namamu di papan juara: juara <nama>`;
  return `== MISI ${m.number}/${m.total}: ${m.title} ==\n\n${m.story}\n\nTugas : ${m.goal}\nJawab : jawab <kode>    Mentok : hint

Mau latihan dari materi artikel? Ketik: kuis`;
}

export const GAME: Command[] = [
  {
    name: "misi", usage: "misi [-lr]", desc: "teka-teki: admin yang hilang",
    long: "Cerita berantai sambil belajar perintah Linux. Berkas petunjuk ada di folder ~/misteri.",
    options: [["-l", "daftar kode yang sudah ditemukan"], ["-r", "ulang dari awal"]], examples: ["misi", "cd ~/misteri && ls"],
    run: async (io): Promise<Result> => {
      if (io.flags.has("-r")) {
        if ((await io.ctx.ask("misi: hapus semua progres? [y/N]"))?.toLowerCase() !== "y") return {};
        await resetGame();
        shownHints.clear();
        await io.ctx.refresh();
        return { out: "progres dihapus" };
      }
      const s = await gameState();
      if (!s) return OFF;
      if (io.flags.has("-l")) return { out: s.codes.map((c, i) => `misi ${String(i + 1).padStart(2)}: ${c}`).join("\n") || "belum ada misi yang selesai" };
      return { out: briefing(s) };
    },
  },
  {
    name: "hint", usage: "hint [-a]", desc: "petunjuk misi, makin lama makin jelas",
    options: [["-a", "tampilkan semua petunjuk"]],
    run: async (io) => {
      const s = await gameState();
      if (!s) return OFF;
      if (!s.mission) return { out: "semua misi sudah selesai" };
      const n = io.flags.has("-a") ? s.hints.length : Math.min(s.hints.length, (shownHints.get(s.done) ?? 0) + 1);
      shownHints.set(s.done, n);
      return { out: s.hints.slice(0, n).map((h, i) => `petunjuk ${i + 1}/${s.hints.length}: ${h}`).join("\n") };
    },
  },
  {
    name: "jawab", usage: "jawab <kode>", desc: "kirim jawaban misi", examples: ["jawab nol-1a2b3c"],
    run: async (io) => {
      const [code] = io.args;
      if (!code) return { err: "cara pakai: jawab <kode>" };
      const res = await answer(code);
      if (!res.ok) return { err: res.error };
      await io.ctx.refresh();
      return { out: `✔ BENAR! Misi ${res.state.done}/${res.state.total} selesai.\n\n${briefing(res.state)}` };
    },
  },
  {
    name: "juara", usage: "juara [nama]", desc: "papan juara teka-teki", examples: ["juara", "juara Budi"],
    run: async (io) => {
      const name = io.args.join(" ");
      if (name) {
        const res = await claim(name);
        if (!res.ok) return { err: `juara: ${res.error}` };
      }
      const list = await champions();
      return { out: list.join("\n") || "belum ada juara. Jadilah yang pertama." };
    },
  },
];
