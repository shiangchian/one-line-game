export const id = "__ID__";
export const mode = "live";
export const levels = 8;
export const width = 100;
export const height = 130;
export const ratio = width / height;

const SECONDS = 40;
const FLOOR = height - 12;

export function start(level) {
  return { level, x: width / 2, things: [], caught: 0, hits: 0, need: 18 + level, ticks: 0, wait: 20 };
}
export function step(state, input, random) {
  let heard = "";
  state.ticks++;
  state.x += Math.max(-2.6, Math.min(2.6, input.x - state.x));
  state.x = Math.max(9, Math.min(width - 9, state.x));
  if (--state.wait <= 0) {
    state.wait = 46 - state.level * 2;
    state.things.push({ x: 8 + random() * (width - 16), y: -5, rock: random() < 0.16 + state.level * 0.02, speed: 0.62 + state.level * 0.05 + random() * 0.25 });
  }
  for (const thing of state.things) {
    thing.y += thing.speed;
    if (Math.abs(thing.y - FLOOR) < 4 && Math.abs(thing.x - state.x) < 9.5) {
      thing.y = height * 2;
      if (thing.rock) { state.hits++; heard = "bad"; } else { state.caught++; heard ||= "good"; }
    }
  }
  state.things = state.things.filter(thing => thing.y < height + 8);
  return heard;
}
export function result(state) {
  if (state.caught >= state.need) return { won: true, score: SECONDS * 60 - state.ticks };
  if (state.hits >= 3 || state.ticks >= SECONDS * 60) return { won: false, score: 0 };
  return null;
}
export function bot(state, skill, random) {
  const low = state.things.filter(thing => thing.y < FLOOR + 2).sort((a, b) => b.y - a.y);
  const rock = low.find(thing => thing.rock && thing.y > FLOOR - 24 && Math.abs(thing.x - state.x) < 13);
  const fruit = low.find(thing => !thing.rock);
  const x = rock ? rock.x + (rock.x > width / 2 ? -26 : 26) : fruit ? fruit.x : width / 2;
  return { x: random() < skill ? x : random() * width, y: FLOOR, down: true };
}

export const score = (state, t) => t("count", state.caught, state.need);
export function message(state, t, result) {
  if (result) return t(result.won ? "won" : "lost");
  return t("playing", Math.max(0, Math.ceil(SECONDS - state.ticks / 60)), 3 - state.hits);
}
export function paint(ctx, state) {
  ctx.fillStyle = "#cfe6f5";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#7fb069";
  ctx.fillRect(0, height - 8, width, 8);
  for (const thing of state.things) {
    ctx.beginPath();
    ctx.arc(thing.x, thing.y, thing.rock ? 4.6 : 4, 0, 7);
    ctx.fillStyle = thing.rock ? "#5b6472" : "#e2553d";
    ctx.fill();
    if (thing.rock) continue;
    ctx.beginPath();
    ctx.ellipse(thing.x + 1.8, thing.y - 4.6, 2.2, 1.1, -0.6, 0, 7);
    ctx.fillStyle = "#3f7d3a";
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(state.x - 11, FLOOR - 4);
  ctx.lineTo(state.x + 11, FLOOR - 4);
  ctx.lineTo(state.x + 8, FLOOR + 5);
  ctx.lineTo(state.x - 8, FLOOR + 5);
  ctx.closePath();
  ctx.fillStyle = "#a8743b";
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = "#7a4f22";
  ctx.stroke();
}
