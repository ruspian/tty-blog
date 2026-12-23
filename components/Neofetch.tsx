import { PROFILE } from "@/lib/profile";

const ART = String.raw`
 ┌──────────┐
 │ >_       │
 │          │
 │ terminal │
 └──────────┘
   ▔▔▔▔▔▔▔▔`;
const SWATCH = ["bg-pink", "bg-orange", "bg-yellow", "bg-green", "bg-cyan", "bg-purple"];

export default function Neofetch({ posts, projects }: { posts: number; projects: number }) {
  const rows = [["OS", "terminal (web)"], ["Shell", "terminal-sh"], ["Theme", "Monokai Pro"], ["Role", PROFILE.role], ["Stack", PROFILE.stack], ["Artikel", String(posts)], ["Proyek", String(projects)]];
  return (
    <div className="flex flex-wrap items-start gap-6">
      <pre className="text-green leading-tight">{ART}</pre>
      <div>
        <p className="text-cyan font-bold">{PROFILE.user}@{PROFILE.host}</p>
        <p className="text-dim">-----------------</p>
        {rows.map(([k, v]) => <p key={k}><b className="text-purple">{k}</b>: {v}</p>)}
        <div className="mt-2 flex">{SWATCH.map((c) => <span key={c} className={`${c} h-4 w-6`} />)}</div>
      </div>
    </div>
  );
}
