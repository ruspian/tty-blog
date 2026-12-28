/** [flag, keterangan, nama nilai]. Ada nama nilai berarti flag itu butuh argumen. */
export type Option = readonly [flag: string, desc: string, value?: string];
export type Parsed = { flags: ReadonlySet<string>; values: ReadonlyMap<string, string>; args: string[] };

/** getopts ala shell: -la, -n5, -n 5, dan "--" untuk mengakhiri opsi. */
export function parseFlags(args: readonly string[], options: readonly Option[], numeric = false): Parsed | { error: string } {
  const known = new Map(options.map(([f, , value]) => [f, !!value]));
  const flags = new Set<string>();
  const values = new Map<string, string>();
  const rest: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i] ?? "";
    if (a === "--") { rest.push(...args.slice(i + 1)); break; }
    if (a.length < 2 || !a.startsWith("-")) { rest.push(a); continue; }
    // head -5 sama dengan head -n 5
    if (numeric && /^-\d+$/.test(a)) { flags.add("-n"); values.set("-n", a.slice(1)); continue; }
    for (let k = 1; k < a.length; k++) {
      const flag = `-${a.charAt(k)}`;
      const takesValue = known.get(flag);
      if (takesValue === undefined) return { error: `opsi tidak dikenal -- '${a.charAt(k)}'` };
      flags.add(flag);
      if (!takesValue) continue;
      const value = a.slice(k + 1) || args[++i];
      if (value === undefined) return { error: `opsi ${flag} butuh nilai` };
      values.set(flag, value);
      break;
    }
  }
  return { flags, values, args: rest };
}

/** Nilai flag berupa bilangan bulat >= 0; null kalau tidak valid. */
export function count(p: Parsed, flag: string, fallback: number): number | null {
  const raw = p.values.get(flag);
  if (raw === undefined) return fallback;
  return /^\d+$/.test(raw) ? Number(raw) : null;
}
