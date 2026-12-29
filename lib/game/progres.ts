import { createHash, createHmac, timingSafeEqual } from "node:crypto";

const short = (slug: string) => createHash("sha256").update(slug).digest("hex").slice(0, 8);
const sign = (list: string) => createHmac("sha256", process.env.GAME_SECRET ?? "").update(`kuis:${list}`).digest("hex").slice(0, 32);

/** Daftar kuis yang sudah dijawab, ditandatangani supaya tidak bisa dipalsukan. */
export function readSolved(value: string): Set<string> {
  const [list = "", mac = ""] = value.split(".");
  const want = Buffer.from(sign(list));
  const got = Buffer.from(mac);
  return got.length === want.length && timingSafeEqual(got, want) ? new Set(list.split("-").filter(Boolean)) : new Set();
}

export const writeSolved = (ids: ReadonlySet<string>) => {
  const list = [...ids].join("-");
  return `${list}.${sign(list)}`;
};

export const quizId = short;
