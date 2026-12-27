import { ADMIN } from "./admin";
import { CONTENT } from "./content";
import { FS } from "./fs";
import { SYSTEM } from "./system";
import { TEXT } from "./text";
import type { Command } from "./types";

export const COMMANDS: ReadonlyMap<string, Command> = new Map([...FS, ...TEXT, ...CONTENT, ...SYSTEM, ...ADMIN].map((c) => [c.name, c]));
