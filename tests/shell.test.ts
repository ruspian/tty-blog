import assert from "node:assert/strict";
import { test } from "node:test";
import { complete, type Spec } from "../lib/shell/complete";
import { expandAliases, expandHistory, parse, raw, tokenize } from "../lib/shell/parse";
import { runLine, type Host } from "../lib/shell/run";
import { createVfs, glob, type Item } from "../lib/shell/vfs";

const item = (slug: string, tags: string[] = []): Item => ({ kind: slug.endsWith(".md") ? "post" : "project", slug, title: slug, tags, draft: false, date: null });
const vfs = createVfs([item("hello-tty.md", ["meta"]), item("hello-dunia.md"), item("catatan/bash.md"), item("tty-blog", ["nextjs"])], ["catatan"]);
const specs = new Map<string, Spec>([
  ["cat", { complete: "path", flags: ["-n"] }], ["cd", { complete: "dir" }], ["cal", {}], ["theme", { complete: ["monokai", "dracula"] }],
  ["man", { complete: "command" }], ["sudo", { complete: "command" }],
]);
const aliases = new Map([["ll", "cat -n"]]);
const tab = (line: string, cwd = "") => complete(line, line.length, { specs, aliases, vfs, cwd });

test("melengkapi nama perintah", () => {
  assert.equal(tab("th").line, "theme ");
  assert.deepEqual(tab("ca").options, ["cal", "cat"]);
});
test("melengkapi berkas, folder, dan awalan bersama", () => {
  assert.equal(tab("cat he").line, "cat hello-");
  assert.deepEqual(tab("cat hello-").options, ["hello-dunia.md", "hello-tty.md"]);
  assert.equal(tab("cat cata").line, "cat catatan/");
  assert.equal(tab("cat catatan/").line, "cat catatan/bash.md ");
  assert.equal(tab("cat b", "catatan").line, "cat bash.md ");
  assert.equal(tab("cd ta").line, "cd tags/");
  assert.equal(tab("cd tags/n").line, "cd tags/nextjs/");
});
test("Tab jalan di semua posisi", () => {
  assert.equal(tab("cat x; th").line, "cat x; theme ");
  assert.equal(tab("cat x | th").line, "cat x | theme ");
  assert.equal(tab("cat x && cat cata").line, "cat x && cat catatan/");
  assert.equal(tab("cat x > cata").line, "cat x > catatan/");
  assert.equal(tab("ll cata").line, "ll catatan/");
  assert.equal(tab("sudo cat cata").line, "sudo cat catatan/");
  assert.equal(tab("man th").line, "man theme ");
  assert.equal(tab("cal cata").line, "cal catatan/");
  assert.equal(tab("theme dr").line, "theme dracula ");
  assert.equal(tab("cat --h").line, "cat --help ");
  assert.equal(tab('cat "cata').line, 'cat "catatan/');
  assert.equal(tab("CAT Hello-T").line, "CAT hello-tty.md ");
});
test("Tab di tengah baris", () => {
  const r = complete("cat cata | wc", 8, { specs, aliases, vfs, cwd: "" });
  assert.equal(r.line, "cat catatan/ | wc");
});
test("parser: kutip, operator, galat", () => {
  const words = tokenize(`echo "a | b" 'c;d' e\\ f`).tokens.flatMap((t) => (t.type === "word" ? [raw(t)] : []));
  assert.deepEqual(words, ["echo", "a | b", "c;d", "e f"]);
  assert.ok("error" in parse(tokenize("| ls").tokens));
  assert.ok("error" in parse(tokenize("ls &&").tokens));
  assert.equal(expandAliases(tokenize("ll x").tokens, aliases).length, 3);
});
test("riwayat ala bash", () => {
  assert.deepEqual(expandHistory("!!", ["ls"]), { line: "ls" });
  assert.deepEqual(expandHistory("!ca | wc", ["cat a", "ls"]), { line: "cat a | wc" });
  assert.deepEqual(expandHistory("echo '!!'", ["ls"]), { line: "echo '!!'" });
  assert.ok("error" in expandHistory("!9", ["ls"]));
});
test("glob", () => {
  assert.deepEqual(glob(vfs, "", "hello-*"), ["hello-dunia.md", "hello-tty.md"]);
  assert.deepEqual(glob(vfs, "", "catatan/*.md"), ["catatan/bash.md"]);
  assert.deepEqual(glob(vfs, "", "*.zip"), ["*.zip"]);
});
test("eksekusi: pipe, status, variabel", async () => {
  const shown: string[] = [];
  const host: Host<never> = {
    aliases, vfs: () => vfs, cwd: () => "", env: () => ({ USER: "guest" }), status: { code: 0 },
    exec: async ([cmd, ...args], stdin) => (cmd === "no" ? { err: "gagal" } : { out: cmd === "up" ? (stdin ?? "").toUpperCase() : args.join(" ") }),
    redirect: async () => ({}),
    show: (r) => shown.push(r.err ?? r.out ?? ""),
  };
  await runLine("echo halo $USER | up; no && echo lewat || echo $?; echo '$USER'", host);
  assert.deepEqual(shown, ["HALO GUEST", "gagal", "1", "$USER"]);
});
