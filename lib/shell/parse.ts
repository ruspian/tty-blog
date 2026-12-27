export type Part = { text: string; quote: "" | "'" | '"' };
export type Op = "|" | "||" | "&&" | ";" | ">" | ">>";
export type Token = { type: "word"; parts: Part[]; start: number; end: number } | { type: "op"; op: Op; start: number; end: number };
export type Word = Extract<Token, { type: "word" }>;
export type Stage = { words: Word[]; redirect?: { target: Word; append: boolean } };
export type Statement = { when: ";" | "&&" | "||"; stages: Stage[] };

const OPS: Op[] = ["||", "&&", ">>", "|", ";", ">"];

/** Kutip yang belum ditutup tetap menghasilkan token, supaya Tab masih bisa melengkapi. */
export function tokenize(line: string): { tokens: Token[]; open: boolean } {
  const tokens: Token[] = [];
  let parts: Part[] = [];
  let start = -1;
  let quote: Part["quote"] = "";
  const add = (text: string, q: Part["quote"], at: number) => {
    if (start < 0) start = at;
    const last = parts.at(-1);
    if (last && last.quote === q) last.text += text;
    else parts.push({ text, quote: q });
  };
  const flush = (end: number) => {
    if (start >= 0) tokens.push({ type: "word", parts, start, end });
    parts = [];
    start = -1;
  };
  for (let i = 0; i < line.length; i++) {
    const c = line.charAt(i);
    if (quote) {
      if (c === quote) quote = "";
      else if (c === "\\" && quote === '"' && /["\\$]/.test(line.charAt(i + 1))) add(line.charAt(++i), "'", i);
      else add(c, quote, i);
      continue;
    }
    if (c === "'" || c === '"') { quote = c; add("", c, i); continue; }
    if (c === "\\" && i + 1 < line.length) { add(line.charAt(i + 1), "'", i); i++; continue; }
    if (/\s/.test(c)) { flush(i); continue; }
    const op = OPS.find((o) => line.startsWith(o, i));
    if (op) { flush(i); tokens.push({ type: "op", op, start: i, end: i + op.length }); i += op.length - 1; continue; }
    add(c, "", i);
  }
  flush(line.length);
  return { tokens, open: quote !== "" };
}

export const raw = (w: Word) => w.parts.map((p) => p.text).join("");

/** Ganti kata pertama setiap perintah dengan isi alias. */
export function expandAliases(tokens: Token[], aliases: ReadonlyMap<string, string>, seen: ReadonlySet<string> = new Set()): Token[] {
  let head = true;
  return tokens.flatMap((t): Token[] => {
    if (t.type === "op") { head = t.op !== ">" && t.op !== ">>"; return [t]; }
    if (!head) return [t];
    head = false;
    const name = t.parts.length === 1 && t.parts[0]?.quote === "" ? t.parts[0].text : "";
    const value = seen.has(name) ? undefined : aliases.get(name);
    return value === undefined ? [t] : expandAliases(tokenize(value).tokens, aliases, new Set([...seen, name]));
  });
}

export function parse(tokens: Token[]): Statement[] | { error: string } {
  const statements: Statement[] = [];
  let stages: Stage[] = [];
  let stage: Stage = { words: [] };
  let when: Statement["when"] = ";";
  const unexpected = (s: string) => ({ error: `sintaks salah di dekat \`${s}'` });
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (!t) continue;
    if (t.type === "word") { stage.words.push(t); continue; }
    if (t.op === ">" || t.op === ">>") {
      const target = tokens[++i];
      if (target?.type !== "word") return unexpected(t.op);
      stage.redirect = { target, append: t.op === ">>" };
      continue;
    }
    if (!stage.words.length) return unexpected(t.op);
    stages.push(stage);
    stage = { words: [] };
    if (t.op !== "|") { statements.push({ when, stages }); stages = []; when = t.op; }
  }
  if (stage.words.length) statements.push({ when, stages: [...stages, stage] });
  else if (stages.length || when !== ";" || stage.redirect) return unexpected("newline");
  return statements;
}

/** !!, !n, !-n, dan !awalan seperti bash. Teks di dalam kutip tunggal dibiarkan. */
export function expandHistory(line: string, history: readonly string[]): { line: string } | { error: string } {
  let missing = "";
  const out = line.replace(/'[^']*'|!(!|-?\d+|[A-Za-z][\w.-]*)/g, (match, ref: string | undefined) => {
    if (ref === undefined) return match;
    const n = Number(ref);
    const found = ref === "!" ? history.at(-1) : Number.isInteger(n) ? (n < 0 ? history.at(n) : history[n - 1]) : [...history].reverse().find((h) => h.startsWith(ref));
    if (found === undefined) missing = match;
    return found ?? match;
  });
  return missing ? { error: `${missing}: tidak ada di riwayat` } : { line: out };
}
