# One Line Game

[中文說明](README.zh-TW.md) | **[Play the example and see how it works](https://shiangchian.github.io/one-line-game/)**

Say one sentence to your AI assistant. Get a phone game that the computer has already played hundreds of times.

![The sentence "Make a phone game about scooping goldfish at a night market" and the game it became](docs/share.png)

> Make a phone game about scooping goldfish at a night market.

You get eight levels, English and Chinese, saved progress, sound and offline play. The result is a plain folder for any website, or one HTML file to send to a friend.

## Install

You need [Node.js](https://nodejs.org) 18 or later. Node.js 22 and Chrome, Edge or Chromium add the phone screen checks.

**Claude Code**

```
claude plugin marketplace add shiangchian/one-line-game
claude plugin install one-line-game@one-line-game
```

**ChatGPT Codex**

```
codex plugin marketplace add shiangchian/one-line-game
codex plugin add one-line-game@one-line-game
```

**Gemini CLI**

```
gemini extensions install https://github.com/shiangchian/one-line-game
```

**Any other assistant that reads skills:** copy the folder `skills/one-line-game` into its skills folder.

Then say your sentence. "Make it harder after level 4" and "change the fish into dumplings" work too.

## What makes it different

Assistants can already write small games. The trouble starts when you play them: a level nobody can win, a button that jumps away from your finger, a text that is cut off. This plugin gives the assistant a frame that stays still and a checker that plays.

`check.mjs` does the following, and the assistant has to fix what it finds:

| Check | How |
| --- | --- |
| Every level can be won, and doing nothing loses | 60 rounds each by a good player, an average player, random taps and nobody |
| Every round ends, and the same moves give the same game | Replays with fixed chance |
| Nothing moves or leaves the screen | Real taps on 320, 390 and 430 px wide screens in each language |
| All words exist in both languages and fit | Compares and measures the texts |
| Works offline and loads nothing from other sites | Reads the files |

It cannot judge whether a game is fun, and it cannot hear the sound. Play a round yourself.

## Use the tools alone

```
cd skills/one-line-game/scripts
node new.mjs my-game --mode turns --name "My Game" --name-zh "我的遊戲" --pitch "One sentence." --pitch-zh "一句話。"
node check.mjs my-game
node serve.mjs my-game --phone
node pack.mjs my-game my-game.html
```

`--phone` shows the game to other devices on your Wi-Fi until you stop it.

## Files

| Path | What it is |
| --- | --- |
| `skills/one-line-game/SKILL.md` | The steps the assistant follows |
| `skills/one-line-game/assets` | The frame and two sample games |
| `skills/one-line-game/scripts` | The tools. No packages to install. |
| `docs` | The website, with the goldfish game |
| `test/run.mjs` | Tests, including games that are broken on purpose |

The plugin runs on your computer and sends nothing anywhere. See [PRIVACY.md](PRIVACY.md).

MIT license.
