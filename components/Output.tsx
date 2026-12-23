import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import type { Item } from "@/app/actions";

export function Doc({ source }: { source: string }) {
  return <article className="md max-w-[80ch]"><Markdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}>{source}</Markdown></article>;
}

export function Listing({ items }: { items: Item[] }) {
  if (!items.length) return <p className="text-dim">empty directory. try: cd ~</p>;
  return <ul>{items.map((i) => (
    <li key={i.kind + i.slug} className="flex flex-wrap gap-x-3">
      <span className="text-yellow">{i.slug}</span><span>{i.title}</span>
      <span className="text-dim">{i.kind}</span><span className="text-cyan">{i.tags.map((t) => `#${t}`).join(" ")}</span>
    </li>))}</ul>;
}

const MAN: [string, string][] = [
  ["ls", "list posts and projects"], ["cat <name>", "read a post or project"],
  ["cd <tag|projects|~>", "filter by topic"], ["whoami", "about me"],
  ["mail <your-email>", "write to me"], ["sound on|off", "key clicks"],
  ["crt on|off", "scanlines"], ["clear", "wipe the screen"], ["pwd / history", "where you are, what you typed"],
  ["login / logout", "admin session"], ["new <slug>", "write or overwrite (admin)"], ["rm <slug>", "delete (admin)"],
];
export function Help() {
  return <div className="man">{MAN.map(([c, d], n) => (
    <p key={c} style={{ "--i": n } as React.CSSProperties} className="grid sm:grid-cols-[24ch_1fr]">
      <b className="text-purple">{c}</b><span>{d}</span></p>))}
    <p style={{ "--i": MAN.length } as React.CSSProperties} className="text-dim">Tab completes, ↑/↓ recalls history, Ctrl+C cancels.</p></div>;
}
