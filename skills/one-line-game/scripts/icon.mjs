import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { openBrowser } from "./browser.mjs";

const folder = resolve(process.argv[2] || ".");
const svg = readFileSync(join(folder, "icon.svg"), "utf8");
const browser = await openBrowser();
if (!browser) { console.error("No Chrome, Edge or Chromium was found, so the PNG icons were left as they are."); process.exit(1); }
try {
  const page = await browser.page({ width: 512, height: 512 });
  await page.run(`document.documentElement.innerHTML = ${JSON.stringify(`<body style="margin:0;overflow:hidden">${svg.replace(/^[^<]*(<\?xml[^>]*>)?/, "").replace("<svg", '<svg style="display:block;width:100vw;height:100vh"')}</body>`)}`);
  for (const size of [180, 512]) {
    await page.size(size, size);
    await page.sleep(120);
    writeFileSync(join(folder, `icon-${size}.png`), await page.shot());
  }
  console.log("Made icon-180.png and icon-512.png from icon.svg.");
} finally { await browser.close(); }
