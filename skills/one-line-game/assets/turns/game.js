export const id = "__ID__";
export const mode = "turns";
export const levels = 8;
export const ratio = 1;

const SIZE = 5;
const near = c => [c, c % SIZE ? c - 1 : -1, c % SIZE < SIZE - 1 ? c + 1 : -1, c - SIZE, c + SIZE].filter(n => n >= 0 && n < SIZE * SIZE);
const flip = (cells, c) => cells.map((lit, i) => near(c).includes(i) ? !lit : lit);
const toggle = (list, c) => list.includes(c) ? list.filter(x => x !== c) : [...list, c];

export function start(level, random) {
  const count = level + 1;
  let cells = Array(SIZE * SIZE).fill(true), path = [];
  while (path.length < count) {
    const c = random.below(SIZE * SIZE);
    if (path.includes(c)) continue;
    path.push(c);
    cells = flip(cells, c);
  }
  return { cells, path, left: count * 3 };
}
export const moves = state => state.cells.map((_, i) => i);
export function play(state, action) {
  const c = Number(action), cells = flip(state.cells, c);
  return { cells, path: toggle(state.path, c), left: state.left - 1, sound: cells.filter(Boolean).length > state.cells.filter(Boolean).length ? "good" : "tap" };
}
export function result(state) {
  if (state.cells.every(Boolean)) return { won: true, score: state.left + 1 };
  return state.left ? null : { won: false, score: 0 };
}
export const bot = state => state.path[0];

export const score = (state, t) => t("left", state.left);
export function message(state, t, result) {
  if (result) return t(result.won ? "won" : "lost");
  return t("dark", state.cells.filter(lit => !lit).length);
}
export function board(state, t) {
  return `<div style="display:grid;grid-template-columns:repeat(${SIZE},1fr);gap:2.4%;height:100%">${state.cells.map((lit, i) => `<button data-act="${i}" aria-label="${t(lit ? "lit" : "unlit")} ${i + 1}" style="min-height:0;padding:0;background:${lit ? "#ffd35c" : "#3b4658"};border-color:${lit ? "#d99a1c" : "#2a3342"}"></button>`).join("")}</div>`;
}
