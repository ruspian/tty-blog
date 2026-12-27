import { headers } from "next/headers";
import { db } from "./db";

/** Alamat pengunjung. Hanya bisa dipercaya kalau ada reverse proxy di depan aplikasi. */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const name = process.env.CLIENT_IP_HEADER;
  if (name) return h.get(name) ?? "tidak-dikenal";
  return h.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "tidak-dikenal";
}

/** Catat satu percobaan; false kalau jatah untuk key ini sudah habis. */
export async function allow(key: string, max: number, windowMs: number): Promise<boolean> {
  const since = new Date(Date.now() - windowMs);
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
    await tx.throttle.deleteMany({ where: { key, createdAt: { lt: since } } });
    if ((await tx.throttle.count({ where: { key } })) >= max) return false;
    await tx.throttle.create({ data: { key } });
    return true;
  });
}

export const forget = (key: string) => db.throttle.deleteMany({ where: { key } });
