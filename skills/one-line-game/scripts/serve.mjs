import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { networkInterfaces } from "node:os";
import { extname, join, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2", ".mp3": "audio/mpeg", ".wasm": "application/wasm" };

export async function serve(folder, { port = 0, host = "127.0.0.1" } = {}) {
  const root = resolve(folder);
  const server = createServer(async (request, answer) => {
    try {
      const path = decodeURIComponent(new URL(request.url, "http://x").pathname), file = resolve(join(root, path.endsWith("/") ? path + "index.html" : path));
      if (file !== root && !file.startsWith(root + sep)) throw new Error("outside");
      const body = await readFile(file);
      answer.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream", "cache-control": "no-store" });
      answer.end(body);
    } catch {
      answer.writeHead(404, { "content-type": "text/plain" });
      answer.end("Not found");
    }
  });
  await new Promise((done, fail) => { server.on("error", fail); server.listen(port, host, done); });
  return { port: server.address().port, close: () => { server.closeAllConnections?.(); server.close(); } };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2), phone = args.includes("--phone"), folder = args.find(a => !a.startsWith("--"));
  if (!folder) { console.error("Usage: node serve.mjs <game folder> [--phone]"); process.exit(2); }
  const { port } = await serve(folder, { port: 8080, host: phone ? "0.0.0.0" : "127.0.0.1" }).catch(() => serve(folder, { host: phone ? "0.0.0.0" : "127.0.0.1" }));
  console.log(`On this computer: http://localhost:${port}/`);
  if (phone) for (const list of Object.values(networkInterfaces())) for (const n of list) if (n.family === "IPv4" && !n.internal) console.log(`On a phone on the same Wi-Fi: http://${n.address}:${port}/`);
  console.log("Press Ctrl+C to stop.");
}
