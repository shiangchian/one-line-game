import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";

const sleep = ms => new Promise(done => setTimeout(done, ms));

function installed() {
  const home = homedir(), found = [process.env.CHROME_PATH];
  if (process.platform === "darwin") for (const root of ["/Applications", join(home, "Applications")]) found.push(`${root}/Google Chrome.app/Contents/MacOS/Google Chrome`, `${root}/Microsoft Edge.app/Contents/MacOS/Microsoft Edge`, `${root}/Brave Browser.app/Contents/MacOS/Brave Browser`, `${root}/Chromium.app/Contents/MacOS/Chromium`);
  if (process.platform === "win32") for (const root of [process.env.PROGRAMFILES, process.env["PROGRAMFILES(X86)"], process.env.LOCALAPPDATA]) found.push(`${root}\\Google\\Chrome\\Application\\chrome.exe`, `${root}\\Microsoft\\Edge\\Application\\msedge.exe`);
  for (const name of ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge"]) found.push(`/usr/bin/${name}`, `/usr/local/bin/${name}`, `/snap/bin/${name}`);
  for (const cache of [process.env.PLAYWRIGHT_BROWSERS_PATH, join(home, ".cache/ms-playwright"), join(home, "Library/Caches/ms-playwright"), "/opt/pw-browsers"]) {
    if (!cache || !existsSync(cache)) continue;
    for (const version of readdirSync(cache).filter(n => n.startsWith("chromium")).sort().reverse())
      for (const inside of ["chrome-linux/chrome", "chrome-linux64/chrome", "chrome-linux/headless_shell", "chrome-headless-shell-linux64/chrome-headless-shell", "chrome-mac/Chromium.app/Contents/MacOS/Chromium"]) found.push(join(cache, version, inside));
  }
  return found.find(path => path && existsSync(path));
}

export async function openBrowser() {
  const path = installed();
  if (!path || typeof WebSocket === "undefined") return null;
  const profile = mkdtempSync(join(tmpdir(), "one-line-game-"));
  const args = ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check", "--mute-audio", "--hide-scrollbars", "--disable-background-networking", "--disable-component-update", "--disable-sync", "--disable-extensions"];
  if (process.platform === "linux" && process.getuid() === 0) args.push("--no-sandbox");
  const child = spawn(path, [...args, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const address = await new Promise((done, fail) => {
    let text = "";
    const timer = setTimeout(() => fail(new Error("The browser did not start.")), 20000);
    child.stderr.on("data", part => { text += part; const m = text.match(/ws:\/\/\S+/); if (m) { clearTimeout(timer); done(m[0]); } });
    child.on("exit", () => fail(new Error("The browser closed before it was ready.")));
  });
  const socket = new WebSocket(address), waiting = new Map(), listeners = new Set();
  await new Promise((done, fail) => { socket.onopen = done; socket.onerror = fail; });
  let count = 0;
  socket.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id) { const { done, fail } = waiting.get(m.id); waiting.delete(m.id); if (m.error) fail(new Error(m.error.message)); else done(m.result); }
    else for (const hear of listeners) hear(m);
  };
  const send = (method, params = {}, sessionId) => new Promise((done, fail) => { waiting.set(++count, { done, fail }); socket.send(JSON.stringify({ id: count, method, params, sessionId })); });

  return {
    async page({ width, height, language = "en-US" }) {
      const { browserContextId } = await send("Target.createBrowserContext");
      const { targetId } = await send("Target.createTarget", { url: "about:blank", browserContextId });
      const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
      const call = (method, params) => send(method, params, sessionId), errors = [];
      let loaded = () => {};
      const hear = m => {
        if (m.sessionId !== sessionId) return;
        if (m.method === "Page.loadEventFired") loaded();
        if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
        if (m.method === "Log.entryAdded" && m.params.entry.level === "error") errors.push(`${m.params.entry.text} ${m.params.entry.url || ""}`.trim());
      };
      listeners.add(hear);
      await Promise.all(["Page.enable", "Runtime.enable", "Log.enable"].map(m => call(m)));
      await call("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 2, mobile: true });
      await call("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
      await call("Emulation.setLocaleOverride", { locale: language }).catch(() => {});
      const touch = (type, x, y) => call("Input.dispatchTouchEvent", { type, touchPoints: x === undefined ? [] : [{ x, y }] });
      return {
        errors,
        sleep,
        async open(url) { const ready = new Promise(done => { loaded = done; }); await call("Page.navigate", { url }); await ready; await sleep(150); },
        async run(code) { const r = await call("Runtime.evaluate", { expression: code, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; },
        async tap(x, y) { await touch("touchStart", x, y); await touch("touchEnd"); },
        async drag(points, pause = 16) { await touch("touchStart", ...points[0]); for (const p of points.slice(1)) { await touch("touchMove", ...p); await sleep(pause); } await touch("touchEnd"); },
        async shot(options = {}) { return Buffer.from((await call("Page.captureScreenshot", { format: "png", ...options })).data, "base64"); },
        async size(w, h, scale = 1) { await call("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: scale, mobile: false }); },
        async close() { listeners.delete(hear); await send("Target.disposeBrowserContext", { browserContextId }); }
      };
    },
    async close() {
      const gone = new Promise(done => child.on("exit", done));
      send("Browser.close").catch(() => {});
      await Promise.race([gone, sleep(3000)]);
      child.kill("SIGKILL");
      socket.close();
      for (let i = 0; i < 5; i++) try { rmSync(profile, { recursive: true, force: true }); break; } catch { await sleep(200); }
    }
  };
}
