import * as game from "./game.js";
import { texts } from "./texts.js";
import { seeded } from "./random.js";

const view = document.querySelector("#view");
const KEY = "one-line-game:" + game.id;
const TICK = 1000 / 60;
const LANGUAGES = Object.keys(texts);
let leave = () => {};
let speaker = null;

function load() {
  const own = navigator.language.toLowerCase();
  const fresh = { lang: LANGUAGES.find(l => own.startsWith(l)) || LANGUAGES[0], sound: true, levels: {} };
  try { return { ...fresh, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return fresh; }
}
function store() {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { return; }
}
const save = load();
const asked = new URLSearchParams(location.search).get("lang");
if (texts[asked]) save.lang = asked;

const t = (key, ...values) => (texts[save.lang][key] ?? key).replace(/\{(\d)\}/g, (all, i) => values[i] ?? all);

const TONES = { tap: [[420, 0.05]], good: [[620, 0.07], [820, 0.09]], bad: [[210, 0.16]], won: [[520, 0.1], [660, 0.1], [880, 0.2]], lost: [[330, 0.14], [240, 0.24]] };
function sound(name) {
  if (!save.sound || !TONES[name]) return;
  speaker ||= new AudioContext();
  if (speaker.state === "suspended") speaker.resume();
  let at = speaker.currentTime;
  for (const [pitch, length] of TONES[name]) {
    const tone = speaker.createOscillator(), level = speaker.createGain();
    tone.type = "triangle";
    tone.frequency.value = pitch;
    level.gain.setValueAtTime(0.14, at);
    level.gain.exponentialRampToValueAtTime(0.001, at + length);
    tone.connect(level).connect(speaker.destination);
    tone.start(at);
    tone.stop(at + length);
    at += length * 0.8;
  }
}

function home() {
  const next = Array.from({ length: game.levels }, (_, i) => i + 1).find(l => !save.levels[l]?.won) || game.levels;
  view.innerHTML = `<section class="home">
    <div class="row">${LANGUAGES.map(l => `<button data-lang="${l}" class="${l === save.lang ? "main" : ""}" aria-pressed="${l === save.lang}">${texts[l].language}</button>`).join("")}<button data-sound aria-pressed="${save.sound}">${t(save.sound ? "soundOn" : "soundOff")}</button></div>
    <h1>${t("name")}</h1>
    <p>${t("pitch")}</p>
    <a class="button main big" href="#play/${next}">${t("play")}</a>
    <h2>${t("levels")}</h2>
    <div class="levels">${Array.from({ length: game.levels }, (_, i) => `<a class="button ${save.levels[i + 1]?.won ? "won" : ""}" href="#play/${i + 1}">${i + 1}</a>`).join("")}</div>
  </section>`;
  view.firstElementChild.addEventListener("click", e => {
    const lang = e.target.closest("[data-lang]")?.dataset.lang;
    if (lang) save.lang = lang;
    else if (e.target.closest("[data-sound]")) save.sound = !save.sound;
    else return;
    store();
    route();
  });
}

function frame(level) {
  view.innerHTML = `<section class="play">
    <header class="top"><a class="button" href="#home" aria-label="${t("home")}">${t("home")}</a><b>${t("level", level)}</b><span class="score"></span></header>
    <div class="space"><div class="board"></div></div>
    <p class="message" role="status"></p>
    <nav class="actions"></nav>
  </section>`;
  const find = s => view.querySelector(s);
  find(".board").style.setProperty("--ratio", game.ratio);
  const page = { board: find(".board"), actions: find(".actions") };
  page.tell = (text, tone = "") => { const m = find(".message"); if (m.textContent !== text) m.textContent = text; m.className = "message " + tone; };
  page.count = text => { const s = find(".score"); if (s.textContent !== text) s.textContent = text; };
  page.end = (state, result) => {
    const before = save.levels[level] || {};
    save.levels[level] = { won: before.won || result.won, best: Math.max(before.best || 0, result.score) };
    store();
    sound(result.won ? "won" : "lost");
    page.tell(game.message(state, t, result), result.won ? "good" : "bad");
    page.actions.innerHTML = `${result.won && level < game.levels ? `<a class="button main" href="#play/${level + 1}">${t("next")}</a>` : ""}<button data-again class="${result.won && level < game.levels ? "" : "main"}">${t("again")}</button>`;
  };
  return page;
}

function playTurns(level) {
  const page = frame(level), random = seeded(Math.random() * 4294967296);
  let state = game.start(level, random), past = [];
  const draw = () => {
    const result = game.result(state);
    page.board.innerHTML = game.board(state, t);
    page.count(game.score(state, t));
    if (result) return page.end(state, result);
    page.tell(game.message(state, t));
    page.actions.innerHTML = `<button data-undo ${past.length ? "" : "disabled"}>${t("undo")}</button><button data-again>${t("restart")}</button>`;
  };
  page.board.addEventListener("click", e => {
    const action = e.target.closest("[data-act]")?.dataset.act;
    if (action === undefined || game.result(state) || !game.moves(state).map(String).includes(action)) return;
    past.push([state, random.mark()]);
    state = game.play(state, action, random);
    sound(state.sound || "tap");
    draw();
  });
  page.actions.addEventListener("click", e => {
    if (e.target.closest("[data-undo]") && past.length) { const [old, mark] = past.pop(); state = old; random.back(mark); draw(); }
    if (e.target.closest("[data-again]")) playTurns(level);
  });
  draw();
}

function playLive(level) {
  leave();
  const page = frame(level), random = seeded(Math.random() * 4294967296);
  const state = game.start(level, random), canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
  const input = { x: game.width / 2, y: game.height / 2, down: false };
  let running = false, over = false, last = 0, owed = 0, asked = 0;
  page.board.append(canvas);
  const paint = () => {
    const scale = canvas.width / game.width;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, game.width, game.height);
    game.paint(ctx, state);
  };
  const fit = new ResizeObserver(([entry]) => {
    const sharp = Math.min(devicePixelRatio || 1, 3);
    canvas.width = Math.max(1, Math.round(entry.contentRect.width * sharp));
    canvas.height = Math.max(1, Math.round(entry.contentRect.height * sharp));
    paint();
  });
  const show = () => { page.count(game.score(state, t)); if (!over) page.tell(running ? game.message(state, t) : t("start")); };
  const loop = now => {
    if (!running || over) return;
    owed = Math.min(owed + now - last, 100);
    last = now;
    while (owed >= TICK && !over) {
      owed -= TICK;
      const heard = game.step(state, input, random);
      if (heard) sound(heard);
      const result = game.result(state);
      if (result) { over = true; page.end(state, result); }
    }
    paint();
    show();
    asked = requestAnimationFrame(loop);
  };
  const go = () => { if (running || over) return; running = true; last = performance.now(); asked = requestAnimationFrame(loop); };
  const point = e => {
    const box = canvas.getBoundingClientRect();
    input.x = (e.clientX - box.left) / box.width * game.width;
    input.y = (e.clientY - box.top) / box.height * game.height;
  };
  const down = e => { point(e); input.down = true; canvas.setPointerCapture?.(e.pointerId); go(); };
  const move = e => { if (input.down || e.pointerType === "mouse") point(e); };
  const up = () => { input.down = false; };
  const hide = () => { if (document.hidden) { running = false; cancelAnimationFrame(asked); show(); } };
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  document.addEventListener("visibilitychange", hide);
  page.actions.innerHTML = `<button data-again>${t("restart")}</button>`;
  page.actions.addEventListener("click", e => { if (e.target.closest("[data-again]")) playLive(level); });
  fit.observe(page.board);
  show();
  leave = () => { over = true; cancelAnimationFrame(asked); fit.disconnect(); document.removeEventListener("visibilitychange", hide); leave = () => {}; };
}

function route() {
  leave();
  document.documentElement.lang = save.lang === "zh" ? "zh-Hant" : save.lang;
  document.title = t("name");
  const [page, level] = location.hash.slice(1).split("/");
  const picked = Math.min(game.levels, Math.max(1, Number(level) || 1));
  if (page !== "play") return home();
  if (game.mode === "live") playLive(picked); else playTurns(picked);
}

document.addEventListener("touchmove", e => { if (view.querySelector(".play") && e.cancelable) e.preventDefault(); }, { passive: false });
addEventListener("hashchange", () => { scrollTo(0, 0); route(); });
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
route();
