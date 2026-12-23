export const PATH = /^([\w-]+\/)*[\w-]+(\.md)?$/;
export const parent = (p: string) => p.slice(0, Math.max(0, p.lastIndexOf("/")));
export const base = (p: string) => p.slice(p.lastIndexOf("/") + 1);
export function resolve(cwd: string, input: string): string {
  const out = input.startsWith("/") || input.startsWith("~") ? [] : cwd.split("/").filter(Boolean);
  for (const s of input.replace(/^~/, "").split("/")) {
    if (s === "..") out.pop();
    else if (s && s !== ".") out.push(s);
  }
  return out.join("/");
}
