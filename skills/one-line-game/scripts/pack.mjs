import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const [, , from, to] = process.argv;
if (!from || !to) { console.error("Usage: node pack.mjs <game folder> <file.html>"); process.exit(2); }
const folder = resolve(from), read = name => readFileSync(join(folder, name), "utf8");
const data = (type, name) => `data:${type};base64,${readFileSync(join(folder, name)).toString("base64")}`;
const order = [], done = new Set();

function visit(name) {
  if (done.has(name)) return;
  done.add(name);
  const names = [];
  let code = read(name)
    .replace(/^import\s+\*\s+as\s+(\w+)\s+from\s+["']\.\/([\w.-]+)["'];?/gm, (all, as, file) => { visit(file); return `const ${as} = modules[${JSON.stringify(file)}];`; })
    .replace(/^import\s+\{([^}]+)\}\s+from\s+["']\.\/([\w.-]+)["'];?/gm, (all, list, file) => { visit(file); return `const {${list.replace(/\sas\s/g, ": ")}} = modules[${JSON.stringify(file)}];`; });
  if (/^import\s/m.test(code)) throw new Error(`${name} has an import that pack.mjs cannot read. Use import { a } from "./file.js" or import * as a from "./file.js".`);
  if (/^export\s+(default|\{|\*)/m.test(code)) throw new Error(`${name} has an export that pack.mjs cannot read. Write export in front of each const or function.`);
  code = code.replace(/^export\s+((?:async\s+)?(?:const|let|function\*?|class)\s+)(\w+)/gm, (all, kind, as) => { names.push(as); return kind + as; });
  order.push(`modules[${JSON.stringify(name)}] = (() => {\n${code}\nreturn { ${names.join(", ")} };\n})();`);
}
visit("app.js");
const script = `const modules = {};\n${order.join("\n")}`.replace(/<\/script/gi, "<\\/script");
const page = read("index.html")
  .replace(/<link rel="manifest"[^>]*>\s*/, "")
  .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>\n${read("style.css")}</style>`)
  .replace(/href="icon\.svg"/, () => `href="${data("image/svg+xml", "icon.svg")}"`)
  .replace(/href="icon-180\.png"/, () => `href="${data("image/png", "icon-180.png")}"`)
  .replace(/<script type="module" src="app\.js"><\/script>/, () => `<script type="module">\n${script}\n</script>`);
writeFileSync(resolve(to), page);
console.log(`Made ${resolve(to)} (${Math.round(Buffer.byteLength(page) / 1024)} KB). It is one file, so it can be sent or uploaded as it is.`);
