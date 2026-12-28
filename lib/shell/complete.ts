import { tokenize, raw, type Word } from "./parse";
import type { Vfs } from "./vfs";

export type Arg = "path" | "dir" | "command" | readonly string[] | null;
export type Spec = { desc?: string; flags?: readonly string[]; flagHints?: Readonly<Record<string, string>>; complete?: Arg | ((args: string[]) => Arg) };
export type CompleteContext = { specs: ReadonlyMap<string, Spec>; aliases: ReadonlyMap<string, string>; vfs: Vfs; cwd: string };
export type Choice = { line: string; cursor: number };
/** choose(i) mengisi pilihan ke-i ke baris; dipakai menu Tab. */
export type Completion = Choice & { options: string[]; hints?: (string | undefined)[]; choose?: (index: number) => Choice };

type Candidate = { value: string; label: string; dir: boolean };

const word = (value: string): Candidate => ({ value, label: value, dir: false });

function paths(ctx: CompleteContext, typed: string, onlyDirs: boolean): Candidate[] {
  const cut = typed.lastIndexOf("/") + 1;
  const head = typed.slice(0, cut);
  const dir = ctx.vfs.locate(ctx.cwd, head || ".");
  if (!ctx.vfs.isDir(dir)) return [];
  return ctx.vfs.list(dir).filter((e) => (!onlyDirs || !e.item) && (typed.slice(cut).startsWith(".") || !e.name.startsWith("."))).map((e) => {
    const slash = e.item ? "" : "/";
    return { value: head + e.name + slash, label: e.name + slash, dir: !e.item };
  });
}

function candidates(ctx: CompleteContext, before: string[], typed: string, redirect: boolean): Candidate[] {
  if (redirect) return paths(ctx, typed, false);
  const names = [...new Set([...ctx.specs.keys(), ...ctx.aliases.keys()])].sort();
  const words = before[0] === "sudo" ? before.slice(1) : before;
  const [first, ...args] = words;
  if (first === undefined) return typed.includes("/") ? paths(ctx, typed, false) : names.map(word);
  const cmd = ctx.aliases.get(first)?.split(/\s+/)[0] ?? first;
  const spec = ctx.specs.get(cmd);
  if (!spec) return paths(ctx, typed, false);
  if (typed.startsWith("-")) return [...(spec.flags ?? []), "--help"].map(word);
  const positional = args.filter((a) => !a.startsWith("-"));
  const kind = typeof spec.complete === "function" ? spec.complete(positional) : spec.complete;
  // Seperti bash: argumen tanpa aturan khusus tetap melengkapi nama berkas.
  if (!kind) return paths(ctx, typed, false);
  if (kind === "command") return names.map(word);
  if (kind === "path" || kind === "dir") return paths(ctx, typed, kind === "dir");
  return kind.map(word);
}

const common = (list: string[]) => list.reduce((a, b) => { let i = 0; while (i < a.length && a[i]?.toLowerCase() === b[i]?.toLowerCase()) i++; return a.slice(0, i); });

function flagSpec(ctx: CompleteContext, before: string[]): Spec | undefined {
  const [first = ""] = before[0] === "sudo" ? before.slice(1) : before;
  return ctx.specs.get(ctx.aliases.get(first)?.split(/\s+/)[0] ?? first);
}

/** Tab ala shell: lengkapi kalau unik, panjangkan sampai awalan bersama, kalau tidak bisa tampilkan pilihan. */
export function complete(line: string, cursor: number, ctx: CompleteContext): Completion {
  const head = line.slice(0, cursor);
  const { tokens } = tokenize(head);
  const last = tokens.at(-1);
  const current: Word | undefined = last?.type === "word" && last.end === head.length ? last : undefined;
  const previous = current ? tokens.slice(0, -1) : tokens;
  const separator = previous.findLastIndex((t) => t.type === "op" && t.op !== ">" && t.op !== ">>");
  const segment = previous.slice(separator + 1);
  const tail = segment.at(-1);
  const redirect = tail?.type === "op";
  const before = segment.flatMap((t) => (t.type === "word" ? [raw(t)] : []));
  const typed = current ? raw(current) : "";
  const all = candidates(ctx, before, typed, redirect);
  let found = all.filter((c) => c.value.startsWith(typed));
  if (!found.length) found = all.filter((c) => c.value.toLowerCase().startsWith(typed.toLowerCase()));
  const unchanged = { line, cursor, options: [] };
  const first = found[0];
  if (!first) return unchanged;

  const start = current?.start ?? cursor;
  const quote = /^["']/.exec(head.slice(start))?.[0] ?? "";
  const insert = (value: string, done: boolean): Completion => {
    const escaped = quote ? quote + value : value.replace(/[\s'"\\|;&<>$*?]/g, "\\$&");
    const text = escaped + (done ? `${quote} ` : "");
    const rest = line.slice(cursor);
    const after = done && rest.startsWith(" ") ? rest.slice(1) : rest;
    return { line: line.slice(0, start) + text + after, cursor: start + text.length, options: [] };
  };
  if (found.length === 1) return insert(first.value, !first.dir);
  const prefix = common(found.map((c) => c.value));
  if (prefix.length > typed.length) return insert(prefix, false);
  const commands = !redirect && !before.filter((w) => w !== "sudo").length && !typed.includes("/");
  return {
    ...unchanged,
    options: found.map((c) => c.label),
    hints: commands
      ? found.map((c) => ctx.specs.get(c.value)?.desc)
      : typed.startsWith("-")
        ? found.map((c) => flagSpec(ctx, before)?.flagHints?.[c.value] ?? (c.value === "--help" ? "bantuan singkat" : undefined))
        : undefined,
    choose: (index) => {
      const chosen = found[index];
      return chosen ? insert(chosen.value, !chosen.dir) : { line, cursor };
    },
  };
}
