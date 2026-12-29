import { quizAnswer, quizList, quizReset, type Entry } from "@/app/kuis";
import { parent, resolve } from "@/lib/path";
import type { Command, Result } from "./types";

function table(all: Entry[]): string {
  const folders = [...new Set(all.map((q) => parent(q.slug)))];
  const groups = folders.map((folder) => {
    const items = all.filter((q) => parent(q.slug) === folder);
    const head = `${folder || "~"}  (${items.filter((q) => q.done).length}/${items.length})`;
    return [head, ...items.map((q) => `  [${q.done ? "✔" : " "}] ${q.slug}`)].join("\n");
  });
  return `${groups.join("\n\n")}\n\nTotal ${all.filter((q) => q.done).length}/${all.length}. Lihat soal: kuis <artikel>`;
}

export const KUIS: Command[] = [
  {
    name: "kuis", usage: "kuis [-r] [artikel] [jawaban]", desc: "soal dari materi artikel", complete: "path",
    long: "Tiap artikel punya satu soal. Baca artikelnya dengan glow, lalu jawab. Huruf besar/kecil diabaikan.",
    options: [["-r", "hapus progres kuis"]], examples: ["kuis", "kuis Linux/01-pengenalan.md", "kuis Git/05-undo-stash-tips.md 'git stash pop'"],
    raw: true,
    run: async (io): Promise<Result> => {
      // raw: jawaban boleh diawali "-" seperti opsi perintah.
      const [first, ...rest] = io.args;
      if (first === "-r") {
        if ((await io.ctx.ask("kuis: hapus semua progres? [y/N]"))?.toLowerCase() !== "y") return {};
        await quizReset();
        return { out: "progres kuis dihapus" };
      }
      const all = await quizList();
      if (!all) return { err: "kuis belum diaktifkan di server ini" };
      if (!first) return { out: all.length ? table(all) : "belum ada artikel yang punya kuis" };
      const slug = resolve(io.ctx.cwd(), first);
      const quiz = all.find((q) => q.slug === slug) ?? all.find((q) => q.slug === first);
      if (!quiz) return { err: `kuis: ${first}: tidak ada kuis. Ketik: kuis` };
      const command = `kuis ~/${quiz.slug}`;
      if (!rest.length) return { out: `${quiz.done ? "✔ sudah benar\n\n" : ""}SOAL: ${quiz.question}\n\nMateri : glow ~/${quiz.slug}\nJawab  : ${command} 'jawabanmu'` };
      const res = await quizAnswer(quiz.slug, rest.join(" "));
      if (!res.ok) return { err: `kuis: ${res.error}` };
      const left = all.filter((q) => !q.done && q.slug !== quiz.slug);
      const next = left.find((q) => parent(q.slug) === parent(quiz.slug) && q.slug > quiz.slug) ?? left[0];
      return { out: `✔ BENAR! ${all.length - left.length}/${all.length} kuis selesai.\n\n${next ? `Lanjut: glow ~/${next.slug}, lalu: kuis ~/${next.slug}` : "Semua materi tamat. Mantap."}` };
    },
  },
];
