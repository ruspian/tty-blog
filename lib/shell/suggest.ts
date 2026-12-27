/** Perintah terdekat untuk salah ketik (jarak edit maksimal 2). */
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
