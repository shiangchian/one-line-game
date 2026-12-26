export const id = "goldfish-night";
export const mode = "live";
export const levels = 8;
export const width = 100;
export const height = 130;
export const ratio = width / height;

const SECONDS = 45;
const NETS = 3;
const REACH = 9;
const EDGE = 11;
const KINDS = [
  { size: 4.2, worth: 1, weight: 15, speed: 0.24, body: "#f26b2c", fin: "#ffb35c", belly: "#ffd9a8" },
  { size: 6.4, worth: 3, weight: 42, speed: 0.17, body: "#2b3040", fin: "#5b6479", belly: "#8c95aa" },
  { size: 4.6, worth: 0, weight: 100, speed: 0.12, crab: true }
];

const clamp = (x, low, high) => Math.max(low, Math.min(high, x));
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function swimmer(kind, random) {
  return { kind, x: EDGE + 6 + random() * (width - EDGE * 2 - 12), y: EDGE + 6 + random() * (height - EDGE * 2 - 12), angle: random() * 6.28, turn: 0, wag: random() * 6, fear: 0 };
}

export function start(level, random) {
  const crowd = [...Array(8).fill(0), ...Array(level >= 3 ? 1 + Math.floor(level / 4) : 0).fill(1), ...Array(level >= 6 ? level - 5 : 0).fill(2)];
  return {
    level, need: 6 + level, caught: 0, nets: NETS, paper: 100, ticks: 0,
    net: { x: width / 2, y: height * 0.62, wet: false, deep: 0 },
    fish: crowd.map(kind => swimmer(kind, random)),
    marks: []
  };
}

function lift(state, random) {
  const { net } = state, held = net.deep < 1 ? [] : state.fish.filter(f => far(f, net) < REACH), crab = held.some(f => KINDS[f.kind].crab);
  state.marks.push({ x: net.x, y: net.y, age: 0, text: "" });
  if (!held.length) return "tap";
  state.paper -= held.reduce((sum, f) => sum + KINDS[f.kind].weight, 0);
  if (state.paper <= 0) return tear(state);
  const worth = held.reduce((sum, f) => sum + KINDS[f.kind].worth, 0);
  state.caught += worth;
  state.marks.push({ x: net.x, y: net.y, age: 0, text: "+" + worth });
  state.fish = state.fish.map(f => held.includes(f) ? { ...swimmer(f.kind, random), ...arrive(random) } : f);
  return crab ? "bad" : "good";
}
function scare(f, net) {
  f.fear = 34;
  f.angle = Math.atan2(f.y - net.y, f.x - net.x);
}
function arrive(random) {
  const left = random() < 0.5;
  return { x: left ? EDGE + 3 : width - EDGE - 3, angle: left ? 0 : 3.14 };
}
function tear(state) {
  state.nets--;
  state.paper = 100;
  state.net.torn = 40;
  state.net.wet = false;
  state.marks.push({ x: state.net.x, y: state.net.y, age: 0, text: "×" });
  return "bad";
}

export function step(state, input, random) {
  const { net } = state;
  let heard = "";
  state.ticks++;
  const goal = { x: clamp(input.x, EDGE + 4, width - EDGE - 4), y: clamp(input.y - 12, EDGE + 4, height - EDGE - 4) };
  const lands = input.down && !net.wet && !(net.torn > 0);
  if (lands) { net.x = goal.x; net.y = goal.y; for (const f of state.fish) if (!KINDS[f.kind].crab && far(f, net) < 13) scare(f, net); }
  const gap = far(goal, net), pace = net.wet ? Math.min(gap, 2.4) : 0;
  if (net.wet && gap > 0.01) { net.x += (goal.x - net.x) / gap * pace; net.y += (goal.y - net.y) / gap * pace; }
  if (net.torn > 0) net.torn--;
  else if (lands) { net.wet = true; net.deep = 0; heard = "tap"; }
  else if (!input.down && net.wet) { net.wet = false; heard = lift(state, random); }
  if (net.wet) {
    net.deep = Math.min(1, net.deep + 1 / 32);
    state.paper -= 0.06 + pace * 0.06;
    if (state.paper <= 0) heard = tear(state);
  }

  const calm = 1 + state.level * 0.05;
  for (const f of state.fish) {
    const kind = KINDS[f.kind], close = net.wet && far(f, net) < 22;
    if (close && pace > 1.1 && !kind.crab) scare(f, net);
    if (random() < 0.02) f.turn = (random() - 0.5) * 0.09;
    f.angle += f.turn;
    f.fear = Math.max(0, f.fear - 1);
    const speed = kind.speed * calm * (f.fear ? 3.2 : 1);
    f.wag += speed * 1.1;
    f.x += Math.cos(f.angle) * speed;
    f.y += Math.sin(f.angle) * speed;
    if (f.x < EDGE + 3 || f.x > width - EDGE - 3) { f.angle = 3.14159 - f.angle; f.x = clamp(f.x, EDGE + 3, width - EDGE - 3); }
    if (f.y < EDGE + 3 || f.y > height - EDGE - 3) { f.angle = -f.angle; f.y = clamp(f.y, EDGE + 3, height - EDGE - 3); }
  }
  for (const m of state.marks) m.age++;
  state.marks = state.marks.filter(m => m.age < 40);
  return heard;
}

export function result(state) {
  if (state.caught >= state.need) return { won: true, score: SECONDS * 60 - state.ticks + state.nets * 300 };
  if (!state.nets || state.ticks >= SECONDS * 60) return { won: false, score: 0 };
  return null;
}

export function bot(state, skill, random) {
  const { net, fish } = state, wild = 1 - skill;
  const near = fish.filter(f => !KINDS[f.kind].crab && (f.kind === 0 || state.paper > 62) && !fish.some(o => KINDS[o.kind].crab && far(o, f) < REACH + 6));
  if (!near.length || net.torn > 0) return { x: net.x, y: net.y + 12, down: false };
  const cost = f => far(f, net) - KINDS[f.kind].worth * 6 + (f.fear ? 25 : 0);
  const best = near.reduce((a, b) => cost(a) <= cost(b) ? a : b);
  const aim = { x: Math.sin(state.ticks / 31) * wild * 16, y: Math.cos(state.ticks / 23) * wild * 16 };
  if (!net.wet) return { x: best.x + Math.cos(best.angle) * 16 + aim.x, y: best.y + Math.sin(best.angle) * 16 + aim.y + 12, down: random() < 0.05 + skill * 0.1 };
  const spot = { x: best.x + aim.x, y: best.y + aim.y }, slow = Math.min(1, (random() < wild * 0.1 ? 2 : 0.95) / Math.max(far(spot, net), 0.01));
  return { x: net.x + (spot.x - net.x) * slow, y: net.y + (spot.y - net.y) * slow + 12, down: net.deep < 1 || (far(best, net) > 5 && random() > wild * 0.02) };
}

export const score = (state, t) => t("count", state.caught, state.need);
export function message(state, t, result) {
  if (result) return t(result.won ? "won" : state.nets ? "late" : "torn");
  const left = Math.max(0, Math.ceil(SECONDS - state.ticks / 60));
  if (state.ticks < 240) return t("how");
  return t(state.net.wet && state.paper < 35 ? "thin" : state.level >= 6 ? "crab" : state.level >= 3 ? "black" : "playing", left, state.nets);
}

function drawFish(ctx, f) {
  const kind = KINDS[f.kind], s = kind.size, wag = Math.sin(f.wag) * 0.5;
  ctx.save();
  ctx.translate(f.x, f.y);
  if (kind.crab) {
    ctx.strokeStyle = "#8f2f3d";
    ctx.lineWidth = 0.9;
    for (const side of [-1, 1]) for (const i of [-1, 0, 1]) { ctx.beginPath(); ctx.moveTo(side * s * 0.6, i * 1.6); ctx.lineTo(side * s * 1.35, i * 2.4 + wag); ctx.stroke(); }
    ctx.fillStyle = "#c8475a";
    ctx.beginPath(); ctx.ellipse(0, 0, s, s * 0.72, 0, 0, 7); ctx.fill();
    for (const side of [-1, 1]) { ctx.beginPath(); ctx.arc(side * s * 0.95, -s * 0.85, 1.7, side > 0 ? 0.4 : -0.7, side > 0 ? 5.6 : 4.5); ctx.lineTo(side * s * 0.95, -s * 0.85); ctx.fill(); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(side * 1.3, -1.4, 0.8, 0, 7); ctx.fill(); ctx.fillStyle = "#c8475a"; }
    ctx.restore();
    return;
  }
  ctx.rotate(f.angle);
  ctx.fillStyle = kind.fin;
  ctx.beginPath(); ctx.moveTo(-s * 0.8, 0); ctx.quadraticCurveTo(-s * 1.6, -s * 0.9 + wag * 2, -s * 2, -s * 0.7 + wag * 3); ctx.quadraticCurveTo(-s * 1.5, wag * 2, -s * 2, s * 0.7 + wag * 3); ctx.quadraticCurveTo(-s * 1.6, s * 0.9 + wag * 2, -s * 0.8, 0); ctx.fill();
  for (const side of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 0.1, side * s * 0.62, s * 0.5, s * 0.22, side * (0.7 + wag * 0.3), 0, 7); ctx.fill(); }
  ctx.fillStyle = kind.body;
  ctx.beginPath(); ctx.ellipse(0, 0, s * 1.12, s * 0.64, 0, 0, 7); ctx.fill();
  ctx.fillStyle = kind.belly;
  ctx.beginPath(); ctx.ellipse(-s * 0.1, 0, s * 0.62, s * 0.2, 0, 0, 7); ctx.fill();
  for (const side of [-1, 1]) { ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(s * 0.72, side * s * 0.34, s * 0.17, 0, 7); ctx.fill(); ctx.fillStyle = "#1b1f2a"; ctx.beginPath(); ctx.arc(s * 0.78, side * s * 0.36, s * 0.09, 0, 7); ctx.fill(); }
  ctx.restore();
}

function drawNet(ctx, state) {
  const { net } = state, up = net.wet ? 0 : 3;
  if (!net.wet) { ctx.fillStyle = "rgb(4 40 58 / 0.25)"; ctx.beginPath(); ctx.ellipse(net.x + 1.5, net.y + 5, REACH, REACH * 0.9, 0, 0, 7); ctx.fill(); }
  ctx.save();
  ctx.translate(net.x, net.y - up);
  if (net.wet) ctx.scale(1.18 - net.deep * 0.18, 1.18 - net.deep * 0.18);
  ctx.strokeStyle = "#e9489a";
  ctx.lineCap = "round";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(REACH * 0.72, REACH * 0.72); ctx.lineTo(REACH * 1.7, REACH * 1.75); ctx.stroke();
  if (!net.torn) {
    ctx.fillStyle = `rgb(255 255 255 / ${net.wet ? 0.8 - net.deep * 0.35 : 0.86})`;
    ctx.beginPath(); ctx.arc(0, 0, REACH, 0, 7); ctx.fill();
    const holes = Math.floor((100 - state.paper) / 22);
    ctx.fillStyle = "rgb(20 104 128 / 0.75)";
    for (let i = 0; i < holes; i++) { const a = i * 2.2 + 0.5; ctx.beginPath(); ctx.ellipse(Math.cos(a) * 5, Math.sin(a) * 5, 1.5 + i * 0.35, 0.8, a, 0, 7); ctx.fill(); }
  }
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(0, 0, REACH, 0, 7); ctx.stroke();
  ctx.restore();
}

export function paint(ctx, state) {
  ctx.fillStyle = "#c2402f";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#fff3dc";
  for (let i = 0; i < 10; i++) ctx.fillRect(i * 10 + 2.5, 0, 5, height);
  ctx.fillStyle = "#1b86a3";
  ctx.beginPath(); ctx.roundRect(EDGE - 5, EDGE - 5, width - EDGE * 2 + 10, height - EDGE * 2 + 10, 15); ctx.fill();
  ctx.fillStyle = "#2ba7bf";
  ctx.beginPath(); ctx.roundRect(EDGE - 2, EDGE - 2, width - EDGE * 2 + 4, height - EDGE * 2 + 4, 12); ctx.fill();
  ctx.strokeStyle = "rgb(255 255 255 / 0.22)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 7; i++) { const x = 20 + (i * 37) % 60, y = 20 + i * 15 + Math.sin(state.ticks / 50 + i) * 1.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 5, y - 2.5, x + 10, y); ctx.quadraticCurveTo(x + 15, y + 2.5, x + 20, y); ctx.stroke(); }
  if (state.net.wet) drawNet(ctx, state);
  for (const f of state.fish) drawFish(ctx, f);
  if (!state.net.wet) drawNet(ctx, state);
  for (const m of state.marks) {
    const fade = 1 - m.age / 40;
    if (m.text) {
      ctx.fillStyle = m.text === "×" ? `rgb(255 240 120 / ${fade})` : `rgb(255 255 255 / ${fade})`;
      ctx.font = "800 11px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(m.text, m.x, m.y - 10 - m.age * 0.25);
    } else {
      ctx.strokeStyle = `rgb(255 255 255 / ${fade * 0.8})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.arc(m.x, m.y, REACH + m.age * 0.3, 0, 7); ctx.stroke();
    }
  }
}
