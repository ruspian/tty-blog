import type { Command } from "./types";

const flagLines = (c: Command) => (c.options ?? []).map(([f, desc, value]) => `    ${(value ? `${f} ${value}` : f).padEnd(18)}${desc}`);

/** Teks untuk --help */
export const synopsis = (c: Command) => [`cara pakai: ${c.usage}`, c.desc, ...flagLines(c)].join("\n");

/** Halaman man */
export function manual(c: Command): string {
  const title = `${c.name.toUpperCase()}(1)`;
  const section = (name: string, body: string[]) => (body.length ? [name, ...body, ""] : []);
  return [
    `${title}${"Panduan Perintah".padStart(40 - title.length + 8)}`,
    "",
    ...section("NAMA", [`    ${c.name} - ${c.desc}`]),
    ...section("SINTAKS", [`    ${c.usage}`]),
    ...section("DESKRIPSI", c.long ? [`    ${c.long}`] : []),
    ...section("OPSI", [...flagLines(c), `    ${"--help".padEnd(18)}bantuan singkat`]),
    ...section("CONTOH", (c.examples ?? []).map((e) => `    $ ${e}`)),
    ...section("CATATAN", c.admin ? ["    Khusus admin (login dulu)."] : []),
  ].join("\n");
}
