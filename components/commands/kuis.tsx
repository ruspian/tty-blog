import { quizAnswer, quizList, quizReset, type Entry } from "@/app/kuis";
import { parent, resolve } from "@/lib/path";
import type { Command, Result } from "./types";

function table(all: Entry[]): string {
  const folders = [...new Set(all.map((q) => parent(q.slug)))];
  const groups = folders.map((folder) => {
    const items = all.filter((q) => parent(q.slug) === folder);
    const head = `${folder || "~"}  (${sum(items, "done")}/${sum(items, "total")})`;
    return [head, ...items.map((q) => `  [${q.question === null ? "✔" : " "}] ${q.slug}  ${q.done}/${q.total}`)].join("\n");
  });
  return `${groups.join("\n\n")}\n\nTotal ${sum(all, "done")}/${sum(all, "total")} soal. Mulai: kuis <artikel>`;
}

const sum = (list: Entry[], key: "done" | "total") => list.reduce((n, q) => n + q[key], 0);

/** Artikel yang rantainya sedang dikerjakan, supaya cukup ketik: kuis <jawaban> */
let active: string | null = null;

function ask(q: Entry): string {
  active = q.slug;
  return `== ${q.slug}  (soal ${q.done + 1}/${q.total}) ==\n\nSOAL: ${q.question}\n\nMateri : glow ~/${q.slug}\nJawab  : kuis 'jawabanmu'`;
}

export const KUIS: Command[] = [
  {
    name: "kuis", usage: "kuis [-r] [artikel] [jawaban]", desc: "soal berantai dari materi artikel", complete: "path",
    long: "Tiap artikel punya rantai soal: benar satu, soal berikutnya muncul. Tamat satu artikel lanjut ke artikel sesudahnya. Huruf besar/kecil diabaikan.",
    options: [["-r", "hapus progres kuis"]], examples: ["kuis", "kuis Linux/01-pengenalan.md", "kuis 'pwd'"],
    raw: true,
    run: async (io): Promise<Result> => {
      // raw: jawaban boleh diawali "-" seperti opsi perintah.
      const [first, ...rest] = io.args;
      if (first === "-r") {
        if ((await io.ctx.ask("kuis: hapus semua progres? [y/N]"))?.toLowerCase() !== "y") return {};
        await quizReset();
        active = null;
        return { out: "progres kuis dihapus" };
      }
      const all = await quizList();
      if (!all) return { err: "kuis belum diaktifkan di server ini" };
      if (!first) return { out: all.length ? table(all) : "belum ada artikel yang punya kuis" };
      const path = resolve(io.ctx.cwd(), first);
      const named = all.find((q) => q.slug === path) ?? all.find((q) => q.slug === first);
      if (named && !rest.length) return { out: named.question === null ? `✔ ${named.slug} sudah tamat (${named.total}/${named.total}). Pilih artikel lain: kuis` : ask(named) };
      // Argumen pertama bukan artikel: seluruhnya dianggap jawaban untuk soal yang sedang terbuka.
      const target = named?.slug ?? active;
      if (!target) return { err: "kuis: pilih artikelnya dulu, misalnya: kuis Linux/01-pengenalan.md" };
      const res = await quizAnswer(target, (named ? rest : io.args).join(" "));
      if (!res.ok) return { err: `kuis: ${res.error}` };
      const score = `✔ BENAR! Total ${sum(res.all, "done")}/${sum(res.all, "total")} soal.`;
      const here = res.all.find((q) => q.slug === target);
      if (here && here.question !== null) return { out: `${score}\n\n${ask(here)}` };
      const open = res.all.filter((q) => q.question !== null);
      const next = open.find((q) => parent(q.slug) === parent(target) && q.slug > target) ?? open[0];
      if (!next) return { out: `${score}\n\nSemua materi tamat. Mantap.` };
      return { out: `${score}\n★ ${target} TAMAT. Lanjut ke artikel berikutnya.\n\n${ask(next)}` };
    },
  },
];
