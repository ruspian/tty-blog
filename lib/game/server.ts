import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { buildLevels, HOME, type Level } from "./story";
import type { Item } from "@/lib/shell/vfs";

export const COOKIE = "tty_misi";
/** Penanda entri papan juara di tabel komentar. */
export const CHAMPION = "[[juara]]";

let cache: { secret: string; levels: Level[] } | null = null;

export function levels(): Level[] | null {
  const secret = process.env.GAME_SECRET;
  if (!secret || secret.length < 16) return null;
  if (cache?.secret !== secret) cache = { secret, levels: buildLevels(secret) };
  return cache.levels;
}

const sign = (done: number) => createHmac("sha256", process.env.GAME_SECRET ?? "").update(`progres:${done}`).digest("hex");

export const token = (done: number) => `${done}.${sign(done)}`;

function read(value: string, max: number): number {
  const [count = "", mac = ""] = value.split(".");
  const done = Number(count);
  if (!Number.isInteger(done) || done < 0 || done > max) return 0;
  const want = Buffer.from(sign(done));
  const got = Buffer.from(mac);
  return got.length === want.length && timingSafeEqual(got, want) ? done : 0;
}

export async function progress(): Promise<{ all: Level[]; done: number; codes: string[] } | null> {
  const all = levels();
  if (!all) return null;
  const done = read((await cookies()).get(COOKIE)?.value ?? "", all.length);
  return { all, done, codes: all.slice(0, done).map((l) => l.code) };
}

/** Berkas yang sudah terbuka: misi yang selesai ditambah misi yang sedang dikerjakan. */
export async function gameFiles(): Promise<Map<string, string>> {
  const p = await progress();
  if (!p) return new Map();
  const open = p.all.slice(0, p.done + 1).flatMap((l) => Object.entries(l.files));
  const readme = "Kasus: admin hilang.\nKetik misi untuk tugasmu, hint kalau mentok, jawab <kode> kalau sudah ketemu.";
  return new Map([[`${HOME}/README.txt`, readme], ...open.map(([name, text]): [string, string] => [`${HOME}/${name}`, text])]);
}

export async function gameCatalog(): Promise<{ items: Item[]; folders: string[] }> {
  const files = await gameFiles();
  const folders = new Set<string>();
  const items = [...files].map(([slug, text]): Item => {
    const parts = slug.split("/");
    for (let i = 1; i < parts.length; i++) folders.add(parts.slice(0, i).join("/"));
    return { kind: "file", slug, title: "", tags: [], draft: false, date: null, size: Buffer.byteLength(text) };
  });
  return { items, folders: [...folders] };
}
