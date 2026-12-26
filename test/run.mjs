import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), ".."), tools = join(root, "skills/one-line-game/scripts");
const temp = mkdtempSync(join(tmpdir(), "one-line-game-test-"));
let failed = 0;
const expect = (ok, title, more = "") => { console.log(`${ok ? "ok  " : "FAIL"}  ${title}${ok ? "" : `\n${more}`}`); if (!ok) failed++; };
const node = (script, ...args) => { try { return { code: 0, text: execFileSync(process.execPath, [join(tools, script), ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }) }; } catch (e) { return { code: e.status, text: e.stdout + e.stderr }; } };
const make = (name, mode, ...more) => node("new.mjs", join(temp, name), "--mode", mode, "--name", `Test "${mode}" & more`, "--name-zh", "測試", "--pitch", "A sentence.", "--pitch-zh", "一句話。", ...more);

for (const mode of ["turns", "live"]) {
  expect(make(mode, mode).code === 0, `new.mjs makes a ${mode} game`);
  const r = node("check.mjs", join(temp, mode), "--screens", join(temp, "screens"));
  expect(r.code === 0 && r.text.includes("ready."), `the ${mode} sample passes every check`, r.text);
  const file = join(temp, `${mode}.html`), packed = node("pack.mjs", join(temp, mode), file);
  expect(packed.code === 0 && !/(src|href)="(?!data:|#)/.test(readFileSync(file, "utf8").replace(/\$\{[^}]*\}/g, "")), `pack.mjs puts the ${mode} game in one file`, packed.text);
}
expect(make("turns", "turns").code !== 0, "new.mjs does not write over a folder that is in use");
expect(make("color", "turns", "--color", "red").code !== 0, "new.mjs refuses a color it cannot use");

const broken = [
  ["turns", "a loop that never ends", "game.js", s => s.replace("const c = Number(action), cells", "while (state.left < 5) {} const c = Number(action), cells"), "never ends"],
  ["turns", "a game that never ends", "game.js", s => s.replace("return state.left ? null : { won: false, score: 0 };", "return null;"), "did not end"],
  ["turns", "an old state that changes", "game.js", s => s.replace("const c = Number(action), cells = flip(state.cells, c);", "const c = Number(action), cells = flip(state.cells, c); state.left--;"), "changes the old state"],
  ["turns", "chance from outside", "game.js", s => s.replace("random.below(SIZE * SIZE)", "Math.floor(Math.random() * SIZE * SIZE)"), "two different games"],
  ["turns", "a move that cannot be tapped", "game.js", s => s.replace('data-act="${i}"', 'data-act="${i || 99}"'), "draws nothing"],
  ["turns", "a level nobody can win", "game.js", s => s.replace("left: count * 3", "left: 1"), "never won"],
  ["turns", "a missing word", "texts.js", s => s.replace(/    lost: "次[^\n]*\n/, "").replace('功了！",', '功了！"'), '"lost" is missing in "zh"'],
  ["turns", "a word that is used but not written", "game.js", s => s.replace('t("dark"', 't("shade"'), 'no "shade"'],
  ["turns", "a file that is missing offline", "sw.js", s => s.replace('"texts.js", ', ""), "does not list texts.js"],
  ["turns", "something from another website", "index.html", s => s.replace("</head>", '<script src="https://example.com/a.js"></script></head>'), "another website"],
  ["turns", "a screen that moves", "style.css", s => s.replace("minmax(0, 1fr) 62px 50px", "auto auto 50px").replace("overflow: hidden; border-left", "border-left").replace(".board { --ratio: 1;", ".board { min-height: calc(200px + 1px * 1); --ratio: 1;"), "must keep its place"],
  ["turns", "a first screen that is too wide", "style.css", s => s.replace(".home .big { width: 100%;", ".home .big { width: 520px;"), "wider than the phone"],
  ["turns", "a message that is too long", "texts.js", s => s.replace("{0} lanterns are dark.", "{0} lanterns are dark. " + "This sentence goes on and on. ".repeat(6)), "does not fit"],
  ["turns", "an error on the page", "game.js", s => s.replace("export const score = (state, t) =>", "export const score = (state, t) => typeof document !== \"undefined\" && state.left % 2 ? nothing.here :"), "reports an error"],
  ["live", "a player who does nothing and wins", "game.js", s => s.replace("need: 18 + level", "need: 1"), "does nothing wins"],
  ["live", "random taps that win", "game.js", s => s.replace("if (state.hits >= 3 ||", "if (").replace("need: 18 + level", "need: 4"), "random taps win"]
];
for (const [mode, title, file, change, words] of broken) {
  const folder = join(temp, "broken");
  rmSync(folder, { recursive: true, force: true });
  cpSync(join(temp, mode), folder, { recursive: true });
  const path = join(folder, file), old = readFileSync(path, "utf8"), changed = change(old);
  if (old === changed) { expect(false, `check.mjs finds ${title}`, "The test did not change the file."); continue; }
  writeFileSync(path, changed);
  const r = node("check.mjs", folder, "--screens", join(temp, "screens"));
  expect(r.code === 1 && r.text.includes(words), `check.mjs finds ${title}`, r.text);
}

const demo = join(root, "docs/goldfish");
if (existsSync(demo)) { const r = node("check.mjs", demo, "--screens", join(temp, "screens")); expect(r.code === 0, "the goldfish game in docs passes every check", r.text); }
rmSync(temp, { recursive: true, force: true });
console.log(failed ? `\n${failed} failed.` : "\nAll good.");
process.exit(failed ? 1 : 0);
