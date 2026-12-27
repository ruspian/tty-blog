import { expandAliases, parse, tokenize, type Word } from "./parse";
import { glob, type Vfs } from "./vfs";

export type Output<N> = { out?: string; err?: string; code?: number; node?: N };
export type Host<N> = {
  aliases: ReadonlyMap<string, string>;
  vfs: () => Vfs;
  cwd: () => string;
  env: () => Record<string, string>;
  status: { code: number };
  exec: (argv: string[], stdin: string | null, piped: boolean) => Promise<Output<N>>;
  redirect: (target: string, text: string, append: boolean) => Promise<Output<N>>;
  show: (result: Output<N>) => void;
};

function expand<N>(host: Host<N>, w: Word): string[] {
  const env: Record<string, string> = { ...host.env(), "?": String(host.status.code) };
  let pattern = false;
  const text = w.parts.map((p) => {
    if (p.quote === "'") return p.text;
    if (p.quote === "" && /[*?]/.test(p.text.replace(/\$\?/g, ""))) pattern = true;
    return p.text.replace(/\$(\?|\w+)/g, (_, k: string) => env[k] ?? "");
  }).join("");
  if (w.parts.every((p) => p.quote === "")) {
    if (!text) return [];
    if (text === "~" || text.startsWith("~/")) return pattern ? glob(host.vfs(), host.cwd(), text) : [text];
  }
  return pattern ? glob(host.vfs(), host.cwd(), text) : [text];
}

export async function runLine<N>(line: string, host: Host<N>): Promise<void> {
  const { tokens, open } = tokenize(line);
  const statements = open ? { error: "kutip belum ditutup" } : parse(expandAliases(tokens, host.aliases));
  if ("error" in statements) { host.status.code = 2; return host.show({ err: statements.error }); }
  for (const s of statements) {
    if ((s.when === "&&" && host.status.code !== 0) || (s.when === "||" && host.status.code === 0)) continue;
    let stdin: string | null = null;
    for (const [i, stage] of s.stages.entries()) {
      const piped = i < s.stages.length - 1 || !!stage.redirect;
      const argv = stage.words.flatMap((w) => expand(host, w));
      let result: Output<N> = argv.length ? await host.exec(argv, stdin, piped) : {};
      host.status.code = result.code ?? (result.err ? 1 : 0);
      if (result.err) host.show({ err: result.err });
      if (stage.redirect) {
        const [target = "", extra] = expand(host, stage.redirect.target);
        const written: Output<N> = extra !== undefined || !target ? { err: "redirect: tujuan ambigu" } : await host.redirect(target, result.out ?? "", stage.redirect.append);
        if (written.err) { host.status.code = 1; host.show({ err: written.err }); }
        result = {};
      }
      if (piped) stdin = result.out ?? "";
      else if (result.out !== undefined || result.node !== undefined) host.show({ out: result.out, node: result.node });
    }
  }
}
