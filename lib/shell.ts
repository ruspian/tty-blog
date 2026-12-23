import { readDoc, type Item } from "@/app/actions";

export const SHELL = ["head", "tail", "wc", "find", "less"];
export type Out = { text: string; page: boolean } | { error: string };

export function suggest(word: string, commands: string[]): string | undefined {
  const distance = (a: string, b: string): number => {
    let row = [...Array(b.length + 1).keys()];
    for (let i = 1; i <= a.length; i++) {
      const next = [i];
      for (let j = 1; j <= b.length; j++) next[j] = Math.min((next[j - 1] ?? 0) + 1, (row[j] ?? 0) + 1, (row[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1));
      row = next;
    }
    return row[b.length] ?? a.length;
  };
  return commands.map((c) => [c, distance(word, c)] as const).filter(([, d]) => d <= 2 && d < word.length).sort((a, b) => a[1] - b[1])[0]?.[0];
}

export async function pipeline(line: string, items: Item[], history: string[]): Promise<Out> {
  let lines: string[] = [];
  let page = false;
  for (const [i, part] of line.split("|").entries()) {
    const [cmd = "", ...args] = part.trim().split(/\s+/);
    const flagN = args.indexOf("-n");
    const n = Math.max(1, Number(flagN >= 0 ? args[flagN + 1] : args.find((a) => /^-\d+$/.test(a))?.slice(1)) || 10);
    const rest = args.filter((a, k) => !a.startsWith("-") && (flagN < 0 || k !== flagN + 1));
    const file = cmd === "grep" ? rest[1] : rest[0];
    if (i === 0 && file && ["cat", "head", "tail", "wc", "less", "grep"].includes(cmd)) {
      const doc = await readDoc(file);
      if (!doc) return { error: `${cmd}: ${file}: berkas tidak ditemukan` };
      lines = doc.markdown.split("\n");
    }
    if (cmd === "ls") lines = items.map((x) => x.slug);
    else if (cmd === "find") lines = items.filter((x) => x.slug.includes(rest[0] ?? "")).map((x) => `./${x.slug}`);
    else if (cmd === "history") lines = history;
    else if (cmd === "echo") lines = [args.join(" ")];
    else if (cmd === "grep") lines = lines.filter((l) => l.toLowerCase().includes((rest[0] ?? "").toLowerCase()));
    else if (cmd === "head") lines = lines.slice(0, n);
    else if (cmd === "tail") lines = lines.slice(-n);
    else if (cmd === "wc") { const t = lines.join("\n"); lines = [`${lines.length} baris  ${t.split(/\s+/).filter(Boolean).length} kata  ${t.length} karakter`]; }
    else if (cmd === "less") page = true;
    else if (cmd !== "cat") return { error: `${cmd}: tidak bisa dipakai di pipe` };
  }
  return { text: lines.join("\n"), page };
}
