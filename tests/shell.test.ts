import assert from "node:assert/strict";
import { test } from "node:test";
import { complete, type Spec } from "../lib/shell/complete";
import { expandAliases, expandHistory, parse, raw, tokenize } from "../lib/shell/parse";
import { runLine, type Host } from "../lib/shell/run";
import { createVfs, glob, type Item } from "../lib/shell/vfs";
import { normalize, quizzesOf, stripQuiz } from "../lib/game/kuis";
import { buildLevels } from "../lib/game/story";
import { count, parseFlags, type Option } from "../lib/shell/flags";
import { allDirs, autocd, highlight, jump, matching, suggestion } from "../lib/shell/zsh";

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
test("saran dan riwayat sesuai awalan", () => {
  const h = ["glow a", "ls", "glow b", "ls"];
  assert.equal(suggestion("gl", h), "ow b");
  assert.equal(suggestion("", h), "");
  assert.deepEqual(matching("glow", h), ["glow a", "glow b"]);
  assert.deepEqual(matching("", h), ["glow a", "glow b", "ls"]);
});
test("warna saat mengetik", () => {
  const kinds = highlight(`cat -n "a" | nope $USER`, (n) => n === "cat");
  assert.deepEqual([kinds[0], kinds[4], kinds[7], kinds[11], kinds[13], kinds[18]], ["command", "option", "string", "operator", "unknown", "variable"]);
});
test("autocd, z, dan menu Tab", () => {
  assert.equal(autocd("..", vfs, "catatan"), "");
  assert.equal(autocd("catatan", vfs, ""), "catatan");
  assert.equal(autocd("hello-tty.md", vfs, ""), null);
  assert.equal(jump(["cat"], allDirs(vfs), {}), "catatan");
  assert.equal(jump(["zzz"], allDirs(vfs), {}), null);
  const menu = tab("cat hello-");
  assert.equal(menu.choose?.(1).line, "cat hello-tty.md ");
});
test("flag gabungan, bernilai, dan tidak dikenal", () => {
  const options: Option[] = [["-l", ""], ["-a", ""], ["-n", "", "jumlah"]];
  const parse = (...a: string[]) => parseFlags(a, options, true);
  const r = parse("-la", "-n5", "x", "--", "-l");
  assert.ok(!("error" in r));
  assert.deepEqual([[...r.flags], r.values.get("-n"), r.args], [["-l", "-a", "-n"], "5", ["x", "-l"]]);
  const short = parse("-3");
  assert.ok(!("error" in short));
  assert.equal(count(short, "-n", 10), 3);
  assert.ok("error" in parse("-z"));
  assert.ok("error" in parse("-n"));
});
test("teka-teki: kode bergantung pada kunci", () => {
  const a = buildLevels("kunci-rahasia-pertama");
  const b = buildLevels("kunci-rahasia-kedua!!");
  assert.equal(a.length, 25);
  assert.notEqual(a[0]?.code, b[0]?.code);
  assert.equal(new Set(a.map((l) => l.code)).size, 25);
});
test("berkas tersembunyi tidak ikut Tab", () => {
  const hidden = createVfs([item(".rahasia.md"), item("biasa.md")], []);
  const at = (line: string) => complete(line, line.length, { specs, aliases, vfs: hidden, cwd: "" }).line;
  assert.equal(at("cat b"), "cat biasa.md ");
  assert.equal(at("cat r"), "cat r");
  assert.equal(at("cat ."), "cat .rahasia.md ");
});
test("kuis: soal dari artikel mengalahkan bawaan, berurutan, dan tidak ikut tampil", () => {
  const text = "# Judul\n<!-- kuis: Apa? | ls | ls -l -->\nisi\n<!-- kuis: Lagi? | pwd -->\n";
  assert.deepEqual(quizzesOf("Linux/01-pengenalan.md", text).map((q) => q.answers), [["ls", "ls -l"], ["pwd"]]);
  assert.equal(stripQuiz(text), "# Judul\nisi\n");
  assert.equal(quizzesOf("Linux/01-pengenalan.md", "isi")[0]?.answers[0], "#");
  assert.equal(quizzesOf("lain.md", "isi").length, 0);
  assert.equal(normalize("sudo UFW status;"), "ufw status");
  assert.equal(normalize(";"), ";");
});
test("kuis: soal tetap tersembunyi walau penulisannya tidak rapi", () => {
  const cases = [
    "<!-- kuis: Apa? | RAHASIA -->", "    <!-- kuis: Apa? | RAHASIA -->", "`<!-- kuis: Apa? | RAHASIA -->`", "- <!-- kuis: Apa? | RAHASIA -->",
    "akhir materi. <!-- kuis: Apa? | RAHASIA -->", "<!— kuis: Apa? | RAHASIA —>", "<!-- Kuis : Apa? |\nRAHASIA -->", "<!-- kuis: Apa? | RAHASIA --> <!-- kuis: Lagi? | RAHASIA -->",
  ];
  for (const text of cases) {
    assert.ok(!stripQuiz(`isi\n${text}\nakhir`).includes("RAHASIA"), text);
    assert.deepEqual(quizzesOf("x.md", text)[0]?.answers, ["RAHASIA"], text);
  }
  assert.equal(stripQuiz("a\n<!-- kuis: Apa? | RAHASIA\nb"), "a\n\nb");
  assert.equal(stripQuiz("akhir. <!-- kuis: Apa? | x -->\nlanjut"), "akhir. \nlanjut");
});
