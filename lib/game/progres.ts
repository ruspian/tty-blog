import { createHash, createHmac, timingSafeEqual } from "node:crypto";

const short = (slug: string) => createHash("sha256").update(slug).digest("hex").slice(0, 8);
const sign = (list: string) => createHmac("sha256", process.env.GAME_SECRET ?? "").update(`kuis:${list}`).digest("hex").slice(0, 32);

/** Jumlah soal yang sudah benar per artikel, ditandatangani supaya tidak bisa dipalsukan. */
export function readSolved(value: string): Map<string, number> {
  const at = value.lastIndexOf(".");
  const list = value.slice(0, at);
  const want = Buffer.from(sign(list));
  const got = Buffer.from(value.slice(at + 1));
  if (at < 0 || got.length !== want.length || !timingSafeEqual(got, want)) return new Map();
  // Cookie lama hanya berisi id: artinya satu soal sudah benar.
  return new Map(list.split("-").filter(Boolean).map((part) => {
    const [id = "", count = "1"] = part.split("_");
    return [id, Number(count)];
  }));
}

export const writeSolved = (done: ReadonlyMap<string, number>) => {
  const list = [...done].map(([id, count]) => `${id}_${count}`).join("-");
  return `${list}.${sign(list)}`;
};

export const quizId = short;
