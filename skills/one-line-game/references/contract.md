# What game.js exports

`random` is a function that returns a number from 0 to 1. It also has `random.below(n)` for a whole number under n and `random.pick(list)`. Use it for every chance. Never use `Math.random`, the clock, the page or the network in `game.js`, or the computer cannot play the game again the same way.

`t` returns a text from `texts.js`: `t("left", 3)` fills `{0}`.

## Both modes

| Export | Meaning |
| --- | --- |
| `id` | Fixed name for saved progress. Lowercase letters, digits and hyphens. |
| `mode` | `"turns"` or `"live"` |
| `levels` | How many levels, usually 8 |
| `ratio` | Width divided by height of the picture. 1 for a square board, about 0.77 for a tall one. Below 0.7 wastes space on short phones. |
| `result(state)` | `null` while playing, then `{ won, score }` |
| `score(state, t)` | Short text at the top right |
| `message(state, t, result)` | One or two short lines under the picture. `result` is set when the round is over. |

## turns

| Export | Meaning |
| --- | --- |
| `start(level, random)` | The first state: plain data only |
| `moves(state)` | Every allowed action, as numbers or strings. Never empty before the result. |
| `play(state, action, random)` | A **new** state. `action` arrives as a string. Set `sound` on it to `"tap"`, `"good"` or `"bad"`. |
| `board(state, t)` | HTML for the picture. Everything that can be tapped is a `<button data-act="...">` with an `aria-label`. |
| `bot(state, random)` | The action a good player would take |

An action with two taps, such as "pick a card, then a place", is two moves: the first one puts `picked` in the state. Allow tapping it again to let go.

Take back works by itself because old states are kept.

## live

| Export | Meaning |
| --- | --- |
| `width`, `height` | Size of the field in your own units, such as 100 by 130. `ratio` is `width / height`. |
| `start(level, random)` | The first state: plain data only |
| `step(state, input, random)` | One sixtieth of a second. Changes `state` in place. Returns `"tap"`, `"good"`, `"bad"` or nothing, to play a sound. |
| `paint(ctx, state)` | Draws the whole field on a canvas, in field units. Keep `state` unchanged here. |
| `bot(state, skill, random)` | An input, as a player with that skill from 0 to 1 |

`input` is `{ x, y, down }` in field units. `down` is true while a finger is on the picture. The round starts at the first touch.

For short effects, keep a list in the state with an age that `step` raises, and draw it in `paint`.
