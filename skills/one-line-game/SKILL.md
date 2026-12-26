---
name: one-line-game
description: Turns one sentence into a finished phone game that runs in a browser, in English and Chinese, with levels, saved progress, sound and offline play. The computer plays every level hundreds of times before the person sees it. Use when someone asks for a small game, says "make me a game about ...", "一句話做遊戲", "幫我做一個遊戲", "做手機遊戲", or wants an existing idea turned into something playable on a phone.
license: MIT
compatibility: Needs Node.js 18 or later. Node.js 22 with Chrome, Edge or Chromium adds the phone screen checks. Without a shell, follow "No shell" at the end.
---

# One line game

The person gives one sentence. Give back a game they can play on their phone, not a plan and not a demo.

`scripts/` and `assets/` below are inside this skill's own folder. Use their full path when you run them.

## 1. Decide the game yourself

Read `references/design.md`, then settle these in a few lines and tell the person in one or two plain sentences:

- What a finger does. One action only.
- How a level is won, and how it is lost. Every game must end.
- The one thing that makes the sentence come alive.
- What gets harder from level 1 to level 8.

Ask nothing unless the sentence has no subject at all. The person can change anything after playing.

Pick the mode:

- `turns`: nothing happens until a tap. Puzzles, cards, merging, boards, words.
- `live`: things move by themselves, 60 steps a second. Catching, dodging, aiming, timing.

Do not use the name, characters or art of an existing game, film or brand. Make your own.

## 2. Make the folder

```
node scripts/new.mjs <folder> --mode live --name "Goldfish Night" --name-zh "夜市撈金魚" --pitch "Scoop the fish before the paper tears." --pitch-zh "在紙網破掉之前，把金魚撈起來。" --color "#0f6e84"
```

The new folder already runs. It holds a small sample game to replace.

## 3. Write the game

Only touch these:

| File | What to do |
| --- | --- |
| `game.js` | Replace all of it. Rules, a computer player and the picture. The exports are in `references/contract.md`. |
| `texts.js` | Every word on the screen, in both languages. Same keys on both sides. |
| `icon.svg` | One simple picture of the game's main thing, on a full square background. Then run `node scripts/icon.mjs <folder>`. |
| `style.css` | The colors at the top, so the frame fits the theme. |

Leave `app.js`, `random.js` and the layout in `style.css` as they are. They keep the screen still, save progress, play sounds, and switch languages. `references/phone.md` explains why, for the rare game that needs a change there.

Keep words short and plain. The Chinese is Taiwan usage. Never build a sentence out of pieces; give each message its own key.

## 4. Let the computer play it

```
node scripts/check.mjs <folder>
```

It checks the files and the words, plays 60 rounds per level with a good player, an average player, random taps and nobody at all, then opens the game on three phone sizes in each language and taps through it.

- Fix every `fix` line and run it again until it says `ready`.
- Read the table. The good player should win most rounds on every level. The average player should win less on later levels. Random taps should mostly lose.
- Look at the screenshots. Is it clear what to touch? Does it look like the sentence the person wrote? Fix what you would not show to a friend.
- Do not weaken the rules or the computer player to make a check pass.

If a check cannot run, say which one, and never report it as passed.

## 5. Hand it over

Start with how to play it, then one sentence on the rules. Pick what fits:

- **Same computer:** `node scripts/serve.mjs <folder>`
- **Phone on the same Wi-Fi:** `node scripts/serve.mjs <folder> --phone`
- **One file to send or upload:** `node scripts/pack.mjs <folder> <name>.html`
- **A link for everyone:** follow `references/publish.md`. Publishing is public, so do it only when the person asks.

Mention anything you could not test, such as sound or a real phone.

## Changes later

Change `game.js` or `texts.js`, run the check again, and raise `VERSION` in `sw.js` so phones that saved the old game get the new one. Keep `id` in `game.js` the same, or saved progress is lost.

## No shell

When you cannot run commands, write one HTML file with everything inside. Read `assets/template/app.js`, `assets/template/style.css` and the sample game for the mode, and keep the same frame: a fixed screen, a message line of fixed height, both languages, saved progress. Say clearly that the computer has not played it.
