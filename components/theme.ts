const THEMES: Record<string, string[]> = {
  monokai: ["#2d2a2e", "#221f22", "#fcfcfa", "#a9dc76", "#a19ea3"],
  dracula: ["#282a36", "#1e1f29", "#f8f8f2", "#50fa7b", "#9aa5ce"],
  gruvbox: ["#282828", "#1d2021", "#ebdbb2", "#b8bb26", "#a89984"],
};
export const THEME_NAMES = Object.keys(THEMES);

export function applyTheme(name: string): boolean {
  const t = THEMES[name];
  if (!t) return false;
  ["bg", "panel", "fg", "green", "dim"].forEach((k, i) => document.documentElement.style.setProperty(`--color-${k}`, t[i] ?? ""));
  try { localStorage.setItem("theme", name); } catch {}
  return true;
}
