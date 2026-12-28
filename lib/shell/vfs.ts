import { base, parent, resolve } from "../path";

export type Item = { kind: "post" | "project" | "file"; slug: string; title: string; tags: string[]; draft: boolean; date: string | null; size?: number };
export type Entry = { name: string; path: string; item?: Item };

/** Folder asli dari database ditambah dua folder virtual: projects/ dan tags/<tag>/. */
export function createVfs(items: readonly Item[], folders: readonly string[]) {
  const tags = [...new Set(items.flatMap((i) => i.tags))].sort();
  const dirs = new Set(["", "projects", "tags", ...tags.map((t) => `tags/${t}`), ...folders]);
  const entry = (path: string, item?: Item): Entry => ({ name: base(path), path, item });

  const list = (dir: string): Entry[] => {
    if (dir === "projects") return items.filter((i) => i.kind === "project").map((i) => ({ name: base(i.slug), path: i.slug, item: i }));
    if (dir === "tags" || dir.startsWith("tags/")) {
      const tag = dir.slice(5);
      return tag ? items.filter((i) => i.tags.includes(tag)).map((i) => ({ name: base(i.slug), path: i.slug, item: i })) : tags.map((t) => entry(`tags/${t}`));
    }
    const sub = [...dirs].filter((d) => d && d !== "tags" && !d.startsWith("tags/") && parent(d) === dir).map((d) => entry(d));
    const virtual = dir === "" && tags.length ? [entry("tags")] : [];
    return [...sub, ...virtual, ...items.filter((i) => parent(i.slug) === dir).map((i) => entry(i.slug, i))].sort((a, b) => Number(!!a.item) - Number(!!b.item) || a.name.localeCompare(b.name));
  };

  /** Ubah path yang diketik menjadi path absolut; berkas di folder virtual diarahkan ke slug aslinya. */
  const locate = (cwd: string, input: string): string => {
    const path = resolve(cwd, input);
    if (dirs.has(path) || items.some((i) => i.slug === path)) return path;
    const dir = parent(path);
    const virtual = dir === "projects" || dir.startsWith("tags/");
    return (virtual && list(dir).find((e) => e.name === base(path))?.path) || path;
  };

  return {
    tags,
    list,
    locate,
    isDir: (path: string) => dirs.has(path),
    file: (path: string) => items.find((i) => i.slug === path),
  };
}
export type Vfs = ReturnType<typeof createVfs>;

const escape = (s: string) => s.replace(/[.+^${}()|[\]\\]/g, "\\$&");

/** Perluas * dan ? terhadap isi folder. Pola tanpa hasil dibiarkan apa adanya, seperti bash. */
export function glob(vfs: Vfs, cwd: string, pattern: string): string[] {
  const cut = pattern.lastIndexOf("/") + 1;
  const head = pattern.slice(0, cut);
  const last = pattern.slice(cut);
  const dir = vfs.locate(cwd, head || ".");
  if (!/[*?]/.test(last) || !vfs.isDir(dir)) return [pattern];
  const re = new RegExp(`^${escape(last).replace(/\*/g, ".*").replace(/\?/g, ".")}$`);
  const found = vfs.list(dir).filter((e) => re.test(e.name) && (last.startsWith(".") || !e.name.startsWith("."))).map((e) => head + e.name);
  return found.length ? found : [pattern];
}
