import { parentPort, workerData } from "node:worker_threads";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";

const { folder } = workerData, load = name => import(pathToFileURL(join(folder, name)).href);
const problems = new Set(), notes = new Set(), said = {}, table = [];
const RUNS = 60, MOVES = 3000, TICKS = 60 * 60 * 5;

try {
  const [game, { texts }, { seeded }] = await Promise.all([load("game.js"), load("texts.js"), load("random.js")]);
  const live = game.mode === "live", copy = x => JSON.parse(JSON.stringify(x));
  const needed = live ? ["id", "mode", "levels", "ratio", "width", "height", "start", "step", "result", "bot", "score", "message", "paint"] : ["id", "mode", "levels", "ratio", "start", "moves", "play", "result", "bot", "score", "message", "board"];
  const missing = needed.filter(n => game[n] === undefined);
  if (!["turns", "live"].includes(game.mode)) problems.add('game.js must export mode as "turns" or "live".');
  if (missing.length) problems.add(`game.js does not export: ${missing.join(", ")}.`);
  if (!problems.size) {
    const voices = Object.keys(texts).map(lang => (said[lang] = new Set(), (key, ...values) => {
      const text = texts[lang][key];
      if (text === undefined) { problems.add(`texts.js has no "${key}" in "${lang}", but game.js uses it.`); return key; }
      return text.replace(/\{(\d)\}/g, (all, i) => { if (values[i] === undefined) problems.add(`game.js uses "${key}" without a value for ${all}.`); return values[i]; });
    }));
    const talk = (state, result) => voices.forEach((t, i) => { said[Object.keys(texts)[i]].add(game.message(state, t, result)); game.score(state, t); });
    const judge = (result, level) => {
      if (typeof result.won !== "boolean" || !Number.isFinite(result.score)) problems.add(`result() on level ${level} must return { won: true or false, score: a number }.`);
      return result;
    };

    const turnRun = (level, seed, choose, strict) => {
      const random = seeded(seed), dice = seeded(seed ^ 0x5bd1e995);
      let state = game.start(level, random), taken = [];
      if (strict && !isDeepStrictEqual(copy(state), state)) problems.add("start() must return plain data (numbers, text, true or false, lists and objects), so that Take back works.");
      for (let n = 0; n < MOVES; n++) {
        const result = game.result(state);
        if (strict) {
          talk(state, result || undefined);
          if (!result) {
            const html = game.board(state, voices[0]), shown = new Set([...html.matchAll(/data-act="([^"]*)"/g)].map(m => m[1]));
            const hidden = game.moves(state).map(String).find(m => !shown.has(m));
            if (hidden !== undefined) problems.add(`Level ${level}: moves() allows "${hidden}", but board() draws nothing with data-act="${hidden}".`);
          }
        }
        if (result) return { ...judge(result, level), length: n, taken, state };
        const moves = game.moves(state);
        if (!moves.length) { problems.add(`Level ${level}: the game is not over, but there is no move left. Return a result there.`); return null; }
        const action = String(choose(state, moves, dice)), before = strict && JSON.stringify(state);
        if (!moves.map(String).includes(action)) { problems.add(`Level ${level}: bot() picked "${action}", which moves() does not allow.`); return null; }
        const after = game.play(state, action, random);
        if (strict && JSON.stringify(state) !== before) { problems.add("play() changes the old state. It must return a new one, so that Take back works."); return null; }
        taken.push(action);
        state = after;
      }
      problems.add(`Level ${level} did not end after ${MOVES} moves. Add a limit, so that every game ends.`);
      return null;
    };
    const liveRun = (level, seed, choose, strict) => {
      const random = seeded(seed), dice = seeded(seed ^ 0x5bd1e995), state = game.start(level, random);
      for (let n = 0; n < TICKS; n++) {
        const result = game.result(state);
        if (strict && (result || n % 30 === 0)) talk(state, result || undefined);
        if (result) return { ...judge(result, level), length: n / 60, state };
        game.step(state, choose(state, dice), random);
      }
      problems.add(`Level ${level} did not end after 5 minutes. Add a time limit, so that every game ends.`);
      return null;
    };
    const run = live ? liveRun : turnRun;
    const good = live ? (s, d) => game.bot(s, 1, d) : (s, m, d) => game.bot(s, d);
    const fair = (s, d) => game.bot(s, 0.5, d);
    const wild = live ? (s, d) => ({ x: d() * game.width, y: d() * game.height, down: d() < 0.5 }) : (s, m, d) => m[d.below(m.length)];
    const idle = () => ({ x: game.width / 2, y: game.height / 2, down: false });

    for (let level = 1; level <= game.levels && !problems.size; level++) {
      const row = { level }, ways = live ? { good, fair, wild, idle } : { good, wild };
      for (const [name, choose] of Object.entries(ways)) {
        const runs = Array.from({ length: RUNS }, (_, i) => run(level, level * 1000 + i, choose, name !== "idle" && i < 6)).filter(Boolean);
        if (problems.size) break;
        row[name] = runs.filter(r => r.won).length / RUNS;
        if (name === "good") row.length = runs.reduce((sum, r) => sum + r.length, 0) / runs.length;
      }
      if (problems.size) break;
      const one = run(level, 77, good, false), two = run(level, 77, good, false);
      if (one && two && JSON.stringify(one) !== JSON.stringify(two)) problems.add("The same start and the same moves gave two different games. Use the random that is passed in, not Math.random or the clock.");
      if (!row.good) problems.add(`Level ${level}: the good player never won in ${RUNS} games. Make it winnable, or make bot() better.`);
      if (row.idle) problems.add(`Level ${level}: a player who does nothing wins ${Math.round(row.idle * 100)}% of the time.`);
      if (row.wild > 0.6) problems.add(`Level ${level}: random taps win ${Math.round(row.wild * 100)}% of the time, so skill does not matter yet.`);
      if (row.length < (live ? 5 : 2)) notes.add(`Level ${level} is over very fast (${row.length.toFixed(1)} ${live ? "seconds" : "moves"}).`);
      table.push(row);
    }
    const first = table[0], last = table[table.length - 1];
    if (first && last !== first) {
      const hard = r => live ? r.fair + r.good : r.good + r.wild;
      if (hard(last) >= hard(first) && last.length <= first.length) notes.add("The last level is not harder than the first one.");
    }
  }
} catch (error) {
  problems.add(`game.js stopped with an error: ${String(error?.stack || error).split("\n").slice(0, 3).join(" ").replaceAll(pathToFileURL(folder).href + "/", "")}`);
}
parentPort.postMessage({ problems: [...problems], notes: [...notes], table, said: Object.fromEntries(Object.entries(said).map(([k, v]) => [k, [...v].sort((a, b) => b.length - a.length).slice(0, 5)])) });
