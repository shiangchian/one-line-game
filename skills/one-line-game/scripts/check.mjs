import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { Worker } from "node:worker_threads";
import { openBrowser } from "./browser.mjs";
import { serve } from "./serve.mjs";

const { values, positionals } = parseArgs({ allowPositionals: true, options: { screens: { type: "string" }, "no-browser": { type: "boolean", default: false } } });
if (!positionals[0]) { console.error("Usage: node check.mjs <game folder> [--screens <folder for screenshots>] [--no-browser]"); process.exit(2); }
const folder = resolve(positionals[0]), here = dirname(fileURLToPath(import.meta.url));
const read = name => readFileSync(join(folder, name), "utf8"), problems = [], notes = [];
const say = (title, before) => console.log(`${problems.length > before ? "PROBLEM" : "ok     "}  ${title}`);

const NEEDED = ["index.html", "style.css", "app.js", "game.js", "texts.js", "random.js", "sw.js", "manifest.webmanifest", "icon.svg", "icon-180.png", "icon-512.png"];
const gone = NEEDED.filter(n => !existsSync(join(folder, n)));
if (gone.length) { console.log(`PROBLEM  Missing files: ${gone.join(", ")}. Start with new.mjs.`); process.exit(1); }

let before = problems.length;
const extra = readdirSync(folder, { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => join(f.parentPath || f.path, f.name).slice(folder.length + 1).replaceAll("\\", "/")).filter(n => !n.startsWith(".") && !["index.html", "sw.js", "README.md", "LICENSE"].includes(n));
const listed = [...(read("sw.js").match(/FILES = \[([^\]]*)\]/)?.[1] || "").matchAll(/"([^"]+)"/g)].map(m => m[1]).filter(n => n !== "./");
for (const n of extra) if (!listed.includes(n)) problems.push(`sw.js does not list ${n}, so it is missing when the phone is offline.`);
for (const n of listed) if (!existsSync(join(folder, n))) problems.push(`sw.js lists ${n}, which does not exist. The game cannot be saved for offline play.`);
for (const n of ["index.html", ...extra].filter(n => /\.(html|js|css|webmanifest)$/.test(n))) {
  const text = read(n);
  if (/__[A-Z_]+__/.test(text)) problems.push(`${n} still has a placeholder: ${text.match(/__[A-Z_]+__/)[0]}.`);
  if (/(src=|url\(|fetch\(|import\(|from\s|href="https?:[^"]*"\s+rel="stylesheet)\s*["'(]?https?:/.test(text)) problems.push(`${n} loads something from another website. Keep every file in the game folder.`);
}
say("Files, offline list and links", before);

before = problems.length;
const temp = mkdtempSync(join(tmpdir(), "one-line-game-"));
let rules;
try {
  for (const n of readdirSync(folder)) if (/\.(js|json)$/.test(n)) cpSync(join(folder, n), join(temp, n));
  writeFileSync(join(temp, "package.json"), '{"type":"module"}');
  const { texts } = await import(pathToFileURL(join(temp, "texts.js")).href);
  const languages = Object.keys(texts), code = read("app.js") + read("game.js");
  const other = /mode = "live"/.test(read("game.js")) ? "undo" : "start";
  const slots = s => [...new Set(s.match(/\{\d\}/g) || [])].sort().join();
  for (const lang of languages) for (const key of new Set(languages.flatMap(l => Object.keys(texts[l])))) {
    const text = texts[lang][key];
    if (typeof text !== "string" || !text.trim()) problems.push(`texts.js: "${key}" is missing in "${lang}".`);
    else if (slots(text) !== slots(texts[languages[0]][key] || text)) problems.push(`texts.js: "${key}" has different {0} slots in "${lang}" and "${languages[0]}".`);
  }
  for (const key of new Set([...code.matchAll(/(?<![\w.])t\("(\w+)"/g)].map(m => m[1]))) if (key !== other && texts[languages[0]][key] === undefined) problems.push(`texts.js has no "${key}", but the game shows it.`);
  if (languages.length < 2) notes.push("The game has only one language.");
  say(`Words in ${languages.length} languages`, before);

  before = problems.length;
  rules = await new Promise(done => {
    const worker = new Worker(join(here, "rules.mjs"), { workerData: { folder: temp } });
    const timer = setTimeout(() => { worker.terminate(); done({ problems: ["The game got stuck while it was being played by the computer. Look for a loop that never ends in game.js."], notes: [], table: [], said: {} }); }, 60000);
    worker.on("message", m => { clearTimeout(timer); done(m); });
    worker.on("error", e => { clearTimeout(timer); done({ problems: [`game.js could not be loaded: ${e.message}`], notes: [], table: [], said: {} }); });
  });
  problems.push(...rules.problems);
  notes.push(...rules.notes);
  say("Rules, played by the computer", before);
  if (rules.table.length) {
    const live = rules.table[0].idle !== undefined, part = x => `${Math.round(x * 100)}%`.padStart(5);
    console.log(`         level  good player${live ? "  average player" : ""}  random taps  ${live ? "seconds" : "moves"}`);
    for (const r of rules.table) console.log(`         ${String(r.level).padStart(5)}  ${part(r.good).padStart(11)}${live ? `  ${part(r.fair).padStart(14)}` : ""}  ${part(r.wild).padStart(11)}  ${r.length.toFixed(1).padStart(live ? 7 : 5)}`);
  }

  before = problems.length;
  const browser = values["no-browser"] || problems.length ? null : await openBrowser();
  if (!browser) notes.push(problems.length ? "The phone screens were not checked yet. Fix the problems above first." : "The phone screens were not checked, because no Chrome, Edge or Chromium was used. Look at them yourself.");
  else {
    const site = await serve(folder), shots = resolve(values.screens || `${folder}-screens`);
    mkdirSync(shots, { recursive: true });
    try {
      const add = text => { if (!problems.includes(text)) problems.push(text); };
      const LAYOUT = `(() => { const q = s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); }; return { top: q(".top"), board: q(".board"), message: q(".message"), actions: q(".actions"), scroll: [scrollX, scrollY] }; })()`;
      for (const [width, height] of [[320, 568], [390, 664], [430, 860]]) for (const lang of languages) {
        const where = `${width}x${height} ${lang}`, page = await browser.page({ width, height, language: lang === "zh" ? "zh-TW" : "en-US" });
        await page.open(`http://127.0.0.1:${site.port}/?lang=${lang}`);
        if (await page.run(`Math.max(document.documentElement.scrollWidth, innerWidth) > ${width}`)) add(`${where}: the first screen is wider than the phone.`);
        const small = await page.run(`[...document.querySelectorAll("a, button")].filter(b => { const r = b.getBoundingClientRect(); return r.width < 40 || r.height < 40; }).map(b => b.textContent.trim())`);
        if (small.length) add(`${where}: too small to tap on the first screen: ${small.join(", ")}.`);
        if (width === 390) writeFileSync(join(shots, `${lang}-home.png`), await page.shot());
        const [x, y] = await page.run(`(() => { const b = document.querySelector('.big'); b.scrollIntoView({ block: "center" }); const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
        await page.tap(x, y);
        await page.sleep(200);
        if (!await page.run(`!!document.querySelector(".play")`)) { add(`${where}: the big button on the first screen does not start a game.`); await page.close(); continue; }
        const still = JSON.stringify(await page.run(LAYOUT)), box = JSON.parse(still);
        for (const [name, [left, top, w, h]] of Object.entries(box).filter(([n]) => n !== "scroll")) if (left < 0 || top < 0 || left + w > width || top + h > height) add(`${where}: "${name}" is partly outside the screen.`);
        if (box.board[2] < width * 0.55) notes.push(`${where}: the board is only ${box.board[2]} px wide.`);
        const look = async step => {
          if (JSON.stringify(await page.run(LAYOUT)) !== still) add(`${where}: the screen moves ${step}. Every part must keep its place and size.`);
          if (await page.run(`(() => { const m = document.querySelector(".message"); return m.scrollHeight > m.clientHeight + 1 || m.scrollWidth > m.clientWidth + 1; })()`)) add(`${where}: this message does not fit: "${await page.run(`document.querySelector(".message").textContent`)}"`);
        };
        await look("at the start");
        if (await page.run(`!!document.querySelector(".board canvas")`)) {
          const [bx, by, bw, bh] = box.board;
          await page.drag(Array.from({ length: 70 }, (_, i) => [bx + bw * (0.5 + 0.42 * Math.sin(i / 7)), by + bh * (0.5 + 0.4 * Math.cos(i / 11))]));
          await look("while a finger moves");
        } else {
          for (let i = 0; i < 24; i++) {
            const spot = await page.run(`(() => { const all = [...document.querySelectorAll("[data-act]")].filter(b => !b.disabled); if (!all.length) return null; const b = all[${i * 7} % all.length], r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, Math.round(Math.min(r.width, r.height))]; })()`);
            if (!spot) break;
            if (spot[2] < 30) add(`${where}: things on the board are only ${spot[2]} px big. Make them 30 px or more.`);
            await page.tap(spot[0], spot[1]);
            await look("after a tap");
          }
        }
        if (width === 390) writeFileSync(join(shots, `${lang}-play.png`), await page.shot());
        for (const text of rules.said[lang] || []) if (await page.run(`(() => { const m = document.querySelector(".message"); m.textContent = ${JSON.stringify(text)}; return m.scrollHeight > m.clientHeight + 1; })()`)) add(`${where}: this message does not fit: "${text}"`);
        for (const error of page.errors) add(`${where}: the page reports an error: ${error.split("\n").slice(0, 2).join(" ")}`);
        await page.close();
      }
      console.log(`${problems.length > before ? "PROBLEM" : "ok     "}  Phone screens in 3 sizes. Screenshots: ${shots}`);
    } finally { site.close(); await browser.close(); }
  }
} finally { rmSync(temp, { recursive: true, force: true }); }

for (const text of notes) console.log(`note     ${text}`);
for (const text of problems) console.log(`fix      ${text}`);
console.log(problems.length ? `\n${basename(folder)}: ${problems.length} to fix.` : `\n${basename(folder)}: ready.`);
process.exit(problems.length ? 1 : 0);
