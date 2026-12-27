import { PROFILE } from "@/lib/profile";

export const PROMPT_THEMES = ["robbyrussell", "bash", "minimal"] as const;
export type PromptTheme = (typeof PROMPT_THEMES)[number];
export const isPromptTheme = (name: string): name is PromptTheme => (PROMPT_THEMES as readonly string[]).includes(name);

type Props = { theme: PromptTheme; admin: boolean; cwd: string; failed: boolean; dirty: boolean };

/** failed mewarnai panah; dirty (admin punya draf) menampilkan ✗ seperti repo git yang kotor. */
export function Prompt({ theme, admin, cwd, failed, dirty }: Props) {
  const path = cwd ? `~/${cwd}` : "~";
  const status = failed ? "text-pink" : "text-green";
  if (theme === "bash") return <span className="text-green">{admin ? "root" : "guest"}@{PROFILE.host}:{path}{admin ? "#" : "$"}</span>;
  if (theme === "minimal") return <span className={status}>{admin ? "#" : "❯"}</span>;
  return (
    <span className="font-bold">
      <span className={status}>➜</span>{"  "}
      {admin && <span className="text-orange">root </span>}
      <span className="text-cyan">{path}</span>
      {dirty && <> <span className="text-purple">blog:(<span className="text-pink">draf</span>)</span> <span className="text-yellow">✗</span></>}
    </span>
  );
}
