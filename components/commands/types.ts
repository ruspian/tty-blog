import type { ReactNode } from "react";
import type { Spec } from "@/lib/shell/complete";
import type { Option, Parsed } from "@/lib/shell/flags";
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
  visits: () => Readonly<Record<string, number>>;
  forgetVisit: (path: string) => void;
  /** false kalau nama temanya tidak dikenal */
  promptTheme: (name: string) => boolean;
  refresh: () => Promise<void>;
  /** null kalau dibatalkan dengan Ctrl+C / Ctrl+D */
  ask: (prompt: string, secret?: boolean) => Promise<string | null>;
  print: (node: ReactNode) => void;
  clear: () => void;
  edit: (slug: string, text: string, readOnly?: boolean) => void;
  page: (text: string, view?: { numbers?: boolean; chop?: boolean }) => void;
  history: () => readonly string[];
  clearHistory: () => void;
  deleteHistory: (n: number) => boolean;
  aliases: Map<string, string>;
  commands: () => ReadonlyMap<string, Command>;
  setPref: (name: "crt" | "sound", on: boolean) => void;
  exec: (argv: string[], stdin: string | null, piped: boolean) => Promise<Result>;
};
/** args sudah bersih dari flag, kecuali untuk perintah raw. */
export type Io = Omit<Parsed, "args"> & { args: string[]; stdin: string | null; piped: boolean; ctx: Ctx };
export type Command = Spec & {
  name: string;
  usage: string;
  desc: string;
  long?: string;
  options?: readonly Option[];
  examples?: readonly string[];
  /** head -5 */
  numeric?: boolean;
  /** argumen diteruskan apa adanya, tanpa dibaca sebagai flag */
  raw?: boolean;
  group?: string;
  admin?: boolean;
  hidden?: boolean;
  run: (io: Io) => Result | Promise<Result>;
};
