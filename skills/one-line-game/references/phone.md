# Why the frame is the way it is

These rules come from games that were tested on real phones. Keep them if you must change `app.js` or `style.css`.

- **Nothing moves.** The play screen has four fixed rows: top, picture, message, buttons. Results, hints and errors appear inside the message row. A row that grows by one line makes people tap the wrong thing.
- **No scrolling while playing.** The play screen is `position: fixed` and `100dvh` high, and `touchmove` is stopped. `100vh` is taller than the visible part in Safari.
- **Safe areas.** `viewport-fit=cover` needs `env(safe-area-inset-*)` padding, or the home bar covers the buttons.
- **Fingers are wide.** Buttons are at least 48 px high. Things on the board are at least 30 px, better 44.
- **Sound needs a touch.** Browsers allow sound only after the first tap, so the sound maker is created there.
- **Clicks, not only touches.** `turns` games use `click`, so mouse, finger and keyboard all work. `live` games use pointer events and `touch-action: none`.
- **Time is counted in steps.** A `live` game always takes 60 steps a second, however fast the screen is. It stops when the page is hidden.
- **Saving can fail.** Private windows may refuse storage, so reading and writing are wrapped.
- **Offline.** `sw.js` asks the network first and falls back to the saved copy. Every file must be in its list.
- **Relative links only.** The game may live in a subfolder, as on GitHub Pages.
