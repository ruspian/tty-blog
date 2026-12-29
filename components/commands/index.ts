import { ADMIN } from "./admin";
import { CONTENT } from "./content";
import { FS } from "./fs";
import { GAME } from "./game";
import { KUIS } from "./kuis";
import { SYSTEM } from "./system";
import { TEXT } from "./text";
import type { Command } from "./types";

const GROUPS: [string, Command[]][] = [["Berkas & folder", FS], ["Olah teks", TEXT], ["Blog", CONTENT], ["Teka-teki", [...GAME, ...KUIS]], ["Shell & sistem", SYSTEM], ["Admin", ADMIN]];

/** Satu daftar opsi dipakai untuk parsing, Tab, dan man. */
export const COMMANDS: ReadonlyMap<string, Command> = new Map(
  GROUPS.flatMap(([group, list]) => list.map((c): [string, Command] => [c.name, {
    ...c,
    group,
    flags: c.flags ?? c.options?.map(([f]) => f),
    flagHints: Object.fromEntries((c.options ?? []).map(([f, desc]) => [f, desc])),
  }])),
);
