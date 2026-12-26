# 一句話做遊戲

[English](README.md) | **[試玩範例，看它怎麼運作](https://shiangchian.github.io/one-line-game/)**

跟 AI 說一句話，就會做出一個手機遊戲，而且電腦已經先玩過幾百次。

![「做一個夜市撈金魚的手機遊戲」這句話，和它變成的遊戲](docs/share.png)

> 做一個夜市撈金魚的手機遊戲。

每個遊戲都有八關、中英文、自動存檔、音效，沒有網路也能玩。做好的是一個資料夾，可以放上任何網站，也能包成一個檔案傳給朋友。

## 安裝

電腦要先有 [Node.js](https://nodejs.org) 18 以上的版本。有 Node.js 22 和 Chrome 或 Edge 的話，還會檢查手機畫面。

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

**其他讀得懂 skill 的 AI：**把 `skills/one-line-game` 資料夾複製到它的 skills 資料夾。

裝好後說出你的那句話。之後也可以說「第 4 關以後難一點」「把魚換成水餃」。

## 和直接叫 AI 做有什麼不同

AI 本來就會寫小遊戲，問題是玩了才發現：有一關根本贏不了、按鈕會跑掉、字被切掉。這個插件給 AI 一個不會亂動的畫面，還有一個會自己玩的檢查工具。

AI 必須把 `check.mjs` 找到的問題修完：

| 檢查什麼 | 怎麼檢查 |
| --- | --- |
| 每一關都贏得了，什麼都不做會輸 | 高手、普通人、亂按、完全不動，各玩 60 次 |
| 每一局都會結束，同樣的操作結果一樣 | 固定亂數重玩 |
| 畫面不會移動，也不會超出螢幕 | 在寬 320、390、430 的畫面上，兩種語言都真的去點 |
| 兩種語言的字都有，而且放得下 | 比對和測量文字 |
| 沒網路也能玩，不載入別的網站 | 檢查檔案 |

它判斷不了好不好玩，也聽不到聲音，所以請自己玩一局。

這個插件只在你的電腦上執行，不會把資料傳出去。詳見 [PRIVACY.md](PRIVACY.md)。

MIT 授權。
