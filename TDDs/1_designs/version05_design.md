version 5 — design
==================

Goal
----
Turn the single-screen v4 platformer into a **two-level game** whose level
layouts live in **external text files** under `src/public/assets/`, loaded
at runtime rather than hardcoded in `level.js`. Completing level 1 advances
to level 2; completing level 2 wins the game.

This is a small, focused step: the gameplay, physics, rendering, and scene
machinery from v4 are unchanged. The only new ideas are (a) level data as
data files and (b) level progression.

Core features
-------------

### 1. Level data in text files

- Each level is a plain `.txt` file: one grid row per line, using the
  exact v4 legend (`#` ground, `=` platform, `$` coin, `^` spike, `@`
  spawn, `.` empty).
- Files live in `src/public/assets/levels/` so Vite serves them at
  `/assets/levels/...` in dev and copies them into `dist/` for the
  offline build.
- v5 ships two: `level1.txt` and `level2.txt`. `level1.txt` is the
  current v4 `LEVEL_MAP` extracted verbatim; `level2.txt` is a new,
  harder layout (more spikes, longer jumps).
- The hardcoded `LEVEL_MAP` array is removed from `src/js/level.js`.
  `parseLevel(rows)` stays exactly as-is — it already takes an array of
  strings, so feeding it file lines instead of a literal needs no change.

### 2. Level loading via the asset pipeline

- Extend `AssetLoader` (`src/js/core/assets.js`) with a text loader, e.g.
  `loadLevel(name, url)` → `fetch(url).then(r => r.text())`, stored in
  `this.levels[name]`.
- Levels are **preloaded** in `main.js` alongside sprites/sounds, inside
  the existing `Promise.all([...])`. Keeping all I/O at startup means the
  game loop and scene transitions stay fully synchronous — no async in
  the middle of gameplay, and the offline test still passes (same-origin
  static files bundled into `dist/`).
- A small manifest constant defines order and names:
  ```js
  export const LEVELS = ["level1", "level2"];   // in constants.js or level.js
  ```

### 3. Level progression

- `GameScene` gains a level index: `new GameScene(game, levelIndex = 0)`.
- `enter()` looks up the level text by `LEVELS[levelIndex]`, splits it
  into rows, and calls the existing `parseLevel(rows)`.
- Win condition changes from "all coins → WinScene" to:
  - all coins **and** more levels remain → next `GameScene(game, idx+1)`
  - all coins **and** last level → `WinScene`
- Lose conditions (spike, fall) are unchanged.

Supporting features (knock-on changes)
--------------------------------------

### Level transition feedback

Jumping straight from level 1 to level 2 with no acknowledgement is
jarring. Add a brief **LevelIntroScene** (or a timed banner inside
`GameScene.enter()`) that shows "Level N" for ~1 second before play
begins. Kept minimal — text on the background colour, auto-advances on a
timer; SPACE may skip it.

### Restart semantics

`R` during play and the LoseScene "retry" both need a defined target —
see open questions. Default: restart the **current** level, not the whole
game.

Non-goals (out of scope for v5)
-------------------------------
- More than two levels (the manifest + loader are built so a third is
  just one file + one array entry, but v5 ships two).
- A level editor or in-game level selection.
- Per-level theming, music, or backgrounds.
- Level metadata in the file (par time, name, author) — rows only.
- Save/continue/checkpoints — dying still restarts a level from scratch.
- Larger-than-screen levels / camera (both levels stay 32 × 20, single
  screen, as in v4).
- Lazy/streamed loading — everything is preloaded at startup.

Visual / UX requirements
------------------------
- Page chrome (header, controls legend, footer) unchanged from v4.
- Canvas still 640 × 400, both level files exactly 32 cols × 20 rows so
  no camera or scaling work is needed.
- Level-intro text legible at the v4 in-canvas text sizes.
- HUD unchanged; optionally append the current level, e.g.
  `coins: 3   level: 2` (decide during implementation).

Technical constraints
---------------------
- No new runtime dependencies. `fetch` of a same-origin static file is a
  browser built-in.
- Game still passes the offline test: `npm run build`, disable network,
  open `dist/index.html` — both levels load and play. (Vite copies
  `public/` into `dist/`; `fetch("/assets/levels/level2.txt")` resolves
  against the local file.)
- All level files plain ASCII, LF line endings, no trailing blank line
  required (`parseLevel` ignores empty trailing rows or they're trimmed
  on load — decide which during implementation).

Architecture notes
-------------------
- `src/js/level.js`: delete `LEVEL_MAP`; keep and re-export `parseLevel`.
  Optionally add a `splitLevel(text)` helper (`text.split(/\r?\n/)`,
  drop trailing empties) so scenes don't repeat the split logic.
- `src/js/core/assets.js`: add `loadLevel(name, url)` and a `levels` map
  plus a `level(name)` getter, mirroring the existing `sprite()` pattern.
- `src/js/main.js`: add the two `assets.loadLevel(...)` calls to the
  preload `Promise.all`.
- `src/js/scenes/game.js`: constructor takes `levelIndex`; `enter()`
  resolves text → rows → `parseLevel`; win handler branches on whether a
  next level exists.
- `src/js/scenes/win.js` / `lose.js`: unchanged except LoseScene's target
  level (see open questions).
- New (if chosen): `src/js/scenes/levelIntro.js` extending `Scene`.
- `LEVELS` manifest lives wherever is least surprising — `constants.js`
  keeps all tunables in one place; `level.js` keeps it next to the
  parser. Recommendation: `level.js`.

Resolved decisions
------------------
These were open questions during design; all are now locked.

- **Death restarts the current level**, not the whole game. Pass the
  level index into `LoseScene` and back into the new `GameScene` so
  retry resumes on the level the player died on. (With only two levels
  and no checkpoints, whole-game restart is tedious rather than tense.)
- **Level-intro is a separate `LevelIntroScene`**, not an in-scene
  banner — consistent with the v4 "one screen = one scene" model and
  keeps `GameScene` free of timer/banner state.
- **The intro auto-advances after ~1s and SPACE skips it immediately.**
  Respects players who have seen "Level 2" repeatedly on retries.
- **The HUD shows the level number**, e.g. `coins: 3   level: 2` — one
  extra `fillText`, removes post-retry ambiguity.
- **Malformed level files fail loudly at load.** `parseLevel` already
  throws on a missing `@` and on unknown characters; lean into that.
  A clear thrown error at startup is the correct UX for the level
  author — better than a level that "mostly works".
- **Short rows are padded to 32 with `.` on load**, with a console
  warning when padding was applied. Hand-editing a 32-wide grid will
  leave ragged rows; requiring exact width turns authoring into
  whitespace-counting. (Note: this is row-width leniency only — it does
  not soften the fail-loudly rule above. A row that is too *long*, has
  unknown characters, or a file missing `@` still fails at load.)
- **Wrong row count fails loudly.** `splitLevel` throws if a file (after
  dropping one trailing blank line) is not exactly `LEVEL_ROWS` (20)
  rows. Width is forgiving via padding, but height is not — a short/tall
  file silently shifts the whole playfield, which is a worse failure
  than a clear startup error. (Confirmed after implementation; the v5
  plan had originally left this open.)
