import { cpSync, existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { plainIcon } from "./png.mjs";

const USAGE = `Usage: node new.mjs <folder> --mode turns|live --name "Name" --name-zh "名稱" --pitch "One sentence." --pitch-zh "一句話。" [--color "#2b6cb0"]`;
const stop = text => { console.error(text); process.exit(2); };
const { values, positionals } = parseArgs({ allowPositionals: true, options: { mode: { type: "string" }, name: { type: "string" }, "name-zh": { type: "string" }, pitch: { type: "string" }, "pitch-zh": { type: "string" }, color: { type: "string", default: "#2b6cb0" } } });
const folder = positionals[0] && resolve(positionals[0]);
if (!folder || !values.name || !values.pitch || !["turns", "live"].includes(values.mode)) stop(USAGE);
if (!/^#[0-9a-f]{6}$/i.test(values.color)) stop("The color must look like #2b6cb0.");
if (existsSync(folder) && readdirSync(folder).some(n => n !== ".git" && n !== "README.md" && n !== "LICENSE")) stop(`${folder} is not empty. Pick a new folder.`);

const assets = join(dirname(fileURLToPath(import.meta.url)), "..", "assets");
cpSync(join(assets, "template"), folder, { recursive: true });
cpSync(join(assets, values.mode), folder, { recursive: true });

const id = values.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "game";
const fill = { ID: id, NAME: values.name, NAME_ZH: values["name-zh"] || values.name, PITCH: values.pitch, PITCH_ZH: values["pitch-zh"] || values.pitch, COLOR: values.color };
const safe = { ".html": s => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;"), ".js": s => JSON.stringify(s).slice(1, -1), ".webmanifest": s => JSON.stringify(s).slice(1, -1) };
for (const file of readdirSync(folder)) {
  if (!/\.(html|css|js|svg|webmanifest)$/.test(file)) continue;
  const clean = safe[file.slice(file.lastIndexOf("."))] || (s => s), path = join(folder, file);
  writeFileSync(path, readFileSync(path, "utf8").replace(/__(ID|NAME_ZH|NAME|PITCH_ZH|PITCH|COLOR)__/g, (all, key) => clean(fill[key])));
}
for (const size of [180, 512]) writeFileSync(join(folder, `icon-${size}.png`), plainIcon(size, values.color));
console.log(`Made ${folder}\nIt is already playable. Now replace game.js and texts.js with the real game, then run check.mjs.`);
