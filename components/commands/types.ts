import type { ReactNode } from "react";
import type { Spec } from "@/lib/shell/complete";
import type { Output } from "@/lib/shell/run";
import type { Vfs } from "@/lib/shell/vfs";

export type Result = Output<ReactNode>;
export type Ctx = {
  admin: () => boolean;
  setAdmin: (v: boolean) => void;
  cwd: () => string;
  previous: () => string;
  cd: (path: string) => void;
  vfs: () => Vfs;
  jump: (query: string[]) => string | null;
  /** false kalau nama temanya tidak dikenal */
  promptTheme: (name: string) => boolean;
  refresh: () => Promise<void>;
  /** null kalau dibatalkan dengan Ctrl+C / Ctrl+D */
  ask: (prompt: string, secret?: boolean) => Promise<string | null>;
  print: (node: ReactNode) => void;
  clear: () => void;
  edit: (slug: string, text: string) => void;
  page: (text: string) => void;
  history: () => readonly string[];
  clearHistory: () => void;
  aliases: Map<string, string>;
  commands: () => ReadonlyMap<string, Command>;
  setPref: (name: "crt" | "sound", on: boolean) => void;
  exec: (argv: string[], stdin: string | null, piped: boolean) => Promise<Result>;
};
export type Io = { args: string[]; stdin: string | null; piped: boolean; ctx: Ctx };
export type Command = Spec & {
  name: string;
  usage: string;
  desc: string;
  admin?: boolean;
  hidden?: boolean;
  run: (io: Io) => Result | Promise<Result>;
};
