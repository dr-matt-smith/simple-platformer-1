version 4 — design
==================

Goal
----
Rebuild the platformer in **vanilla JavaScript** with **no game-engine
dependency** (Kaplay is removed). The point is educational: every line of
gameplay, rendering, input, and collision is code we own. v4 deliberately
shrinks the feature set to an MVP so the engine layer stays small and
readable — richer features return in v5+.

Scope
-----

### In
- Title screen, game scene, win screen, lose screen.
- Single-screen level (fits the 640 × 400 canvas, no camera scrolling).
- Static platforms only.
- Player: left/right movement, single jump, gravity, AABB collisions.
- Coins to collect (all-collected → win).
- Spikes to avoid (touch → lose).
- `R` to restart from the game scene.
- Coin pickup sound.
- ASCII-string level map (kept from v3 — it's a nice authoring format,
  independent of the engine).

### Out (deferred to v5+)
- Moving platforms (horizontal patrol, vertical lift).
- Double jump.
- Camera follow / multi-screen levels.
- Animated sprites.
- Multiple levels / progression.
- Mobile / touch controls.
- Persistence (high scores).

Architecture
------------

### Module layout (target)
```
src/
  index.html
  css/                # unchanged from v3
  js/
    main.js           # entrypoint: build canvas, load assets, start Game
    constants.js      # tunables (SPEED, JUMP_FORCE, GRAVITY, TILE, …)
    logger.js         # unchanged from v3
    core/
      game.js         # Game class — owns loop, current scene, canvas ctx
      scene.js        # Scene base class (enter/exit/update/draw/onKey)
      input.js        # Input — keyboard state, edge-triggered keypress
      assets.js       # AssetLoader — sprites (Image) + sounds (HTMLAudio)
      aabb.js         # rect-vs-rect collision helpers
    entities/
      player.js       # Player class (pos, vel, update, draw)
      platform.js     # Platform class
      coin.js         # Coin class
      spike.js        # Spike class
    scenes/
      title.js        # TitleScene
      game.js         # GameScene
      win.js          # WinScene
      lose.js         # LoseScene
    level.js          # LEVEL_MAP + parseLevel(rows) → { player, platforms, coins, spikes }
```

### Classes / responsibilities

**`Game`** — single instance, created in `main.js`.
- Holds `canvas`, `ctx`, `assets`, `input`, and `currentScene`.
- Runs the loop via `requestAnimationFrame`; computes `dt` (clamped, e.g.
  max 1/30s to avoid tunneling after tab-blur).
- Exposes `setScene(sceneInstance)` — calls `exit()` on the old scene,
  `enter()` on the new one. This is the replacement for Kaplay's `go(...)`
  and the v3 `register*Scene` pattern.

**`Scene` (base class)** — methods scenes can override:
- `enter()` / `exit()` — setup / teardown.
- `update(dt)` — per-frame logic.
- `draw(ctx)` — per-frame rendering.
- `onKeyDown(key)` / `onKeyPress(key)` — input hooks (called by Input).

**`TitleScene`** — draws title + controls legend; `SPACE` → switches to
`GameScene`.

**`GameScene`** — owns the level entities, runs physics, handles input,
checks win/lose, swaps scene on transition.

**`WinScene` / `LoseScene`** — show final score + `SPACE` to return to
title (or directly restart `GameScene` — see open questions).

**Entities** — plain classes with `update(dt, scene)` and `draw(ctx, assets)`.
`Platform`, `Coin`, `Spike` are mostly data + rectangle bounds. `Player`
owns velocity, jump state, and movement logic.

**`Input`** — listens once on `window`; maintains a `Set` of currently
held keys (for `isDown`) and a per-frame queue of just-pressed keys
(consumed by `onKeyPress`). Scene gets both `isDown(key)` and
`wasPressed(key)` style access.

**`AssetLoader`** — `loadSprite(name, url)` returns a promise that
resolves when the `Image` has loaded. `loadSound(name, url)` wraps
`HTMLAudioElement` (or `AudioBuffer` if we go Web Audio — see open
questions). `main.js` awaits `Promise.all([...])` before starting the
loop.

### Game loop (sketch)
```js
let last = performance.now();
const tick = (now) => {
  const dt = Math.min((now - last) / 1000, 1/30);
  last = now;
  input.beginFrame();          // capture just-pressed set
  currentScene.update(dt);
  ctx.clearRect(0, 0, W, H);
  currentScene.draw(ctx);
  input.endFrame();            // flush just-pressed
  requestAnimationFrame(tick);
};
requestAnimationFrame(tick);
```

### Physics & collisions
- All entities expose `{ x, y, w, h }` bounds (top-left anchored — simpler
  than Kaplay's `anchor("center")`).
- Player has `vx`, `vy`. Each frame:
  1. `vy += GRAVITY * dt`.
  2. `x += vx * dt`, then resolve horizontal collisions against platforms
     (push out on x axis).
  3. `y += vy * dt`, then resolve vertical collisions; if landing from
     above, set `onGround = true` and zero `vy`.
- Coin pickup and spike hit are simple rect-vs-rect overlap checks; no
  axis resolution needed.
- Falling off the bottom of the canvas → lose (same as v3 fall-off-world).

### Rendering
- Canvas 2D, 640 × 400, retrieved from `<canvas id="game">` in `index.html`.
- Letterboxing handled in CSS (`object-fit: contain` on the wrapper, or
  fixed pixel size with margin auto) — Kaplay's `letterbox: true` is gone,
  so we replicate it in `layout.css`.
- Background colour: `ctx.fillRect` with the v3 colour `[24,26,32]` at
  the start of each draw (or set as canvas CSS background and just clear
  to transparent).
- Sprites drawn with `ctx.drawImage(img, x, y)`. Platforms drawn with
  `ctx.fillStyle` + `ctx.fillRect`.

### Audio
- Coin pickup plays a short mp3. Start with `HTMLAudioElement.play()` and
  `.cloneNode()` for overlapping triggers; if that's too clunky, switch
  to Web Audio + a single decoded `AudioBuffer`. (See open questions.)
- Browsers block audio until first user gesture — `TitleScene → SPACE`
  is that gesture, so by the time the GameScene runs we're cleared to
  play sound.

Level format
------------
- Kept as an ASCII array of strings, but **resized to a single screen**:
  - `LEVEL_COLS = 32`, `LEVEL_ROWS = 20`, `TILE = 20` → 640 × 400 exactly.
  - Old 64-wide v3 map is shrunk / re-authored.
- `parseLevel(rows)` walks the grid once and returns a structured object:
  ```js
  { player: {x, y}, platforms: [...], coins: [...], spikes: [...], ground: [...] }
  ```
  No more recipes-as-callbacks; the parser instantiates the right entity
  class per character. `GameScene.enter()` calls `parseLevel(LEVEL_MAP)`
  and stores the result.

Scenes — flow
-------------
```
TitleScene  --SPACE-->  GameScene
GameScene   --all coins collected-->  WinScene
GameScene   --touch spike OR fall off-->  LoseScene
GameScene   --R-->  (reset GameScene)
WinScene    --SPACE-->  TitleScene  (or GameScene — see open questions)
LoseScene   --SPACE-->  TitleScene  (or GameScene — see open questions)
```

Scene transitions all go through `game.setScene(new XxxScene(game))`. No
global `go(...)`; the scene receives the `Game` instance in its
constructor.

Non-goals (v4)
--------------
- Building a general-purpose engine. The code is bespoke to *this* game;
  abstractions only appear where they reduce duplication right now.
- ECS / component composition. Plain class inheritance + composition by
  hand is fine at this scale.
- Tooling change beyond removing Kaplay. Vite stays (dev server, asset
  pipeline). Playwright tests stay.

Visual / UX requirements
------------------------
- Page chrome (header, controls legend in the HTML, footer) **unchanged**
  from v3.
- Canvas still 640 × 400, letterboxed via CSS.
- Title screen text legible at the v3 in-canvas text sizes (see recent
  commit "bump in-scene text sizes for readability").
- Score HUD: top-left, monospace, drawn in `GameScene.draw` (no `fixed()`
  needed — there's no camera in v4).

Technical constraints
---------------------
- No Kaplay. `kaplay` is removed from `package.json` dependencies.
- No new runtime dependencies. Vanilla browser APIs only.
- All assets stay local under `src/public/assets/`. Game runs fully
  offline.
- Existing Playwright tests should still pass — or be updated where they
  asserted Kaplay-specific behaviour. Tests that hit the canvas via DOM
  selectors / screenshots are the safer kind to lean on.

Migration from v3
-----------------
- Delete: `kaplay` import, `Object.assign(globalThis, k)`, `register*Scene`
  files in their v3 form, `tileRecipes` (the recipe-as-callback style).
- Keep / port: `constants.js` values (some unused ones can go), the
  `logger.js` event format, the ASCII map idea, the asset files
  themselves (`bean.png`, `coin.png`, `spike.png`, `coin.mp3`).
- Rewrite: every scene file as a class extending `Scene`.
- New: `core/` directory (game loop, scene base, input, assets, aabb).

Open questions / things to decide during implementation
-------------------------------------------------------
- **Win/Lose → where does SPACE go?** Back to title (clean restart, lets
  the player re-read controls) or straight into a new GameScene (faster
  retry loop). Recommendation: → title on win, → game on lose. Retry-fast
  on failure, celebrate-then-reset on success.
- **Audio API:** `HTMLAudioElement.cloneNode().play()` is one line and
  good enough for a single pickup sound; Web Audio is more correct but
  more code. Recommendation: start with HTMLAudio, switch only if we hit
  latency or overlap problems.
- **Pixel scaling:** keep the v3 look (640 × 400 letterboxed, browser
  scales it) or set `imageSmoothingEnabled = false` for crisp pixels?
  Recommendation: disable smoothing — sprites are pixel art and look
  better unfiltered.
- **Where does the player's draw rectangle anchor?** v3 used centre
  anchoring (Kaplay's `anchor("center")`). Top-left is simpler for AABB
  but changes spawn-y math. Recommendation: top-left throughout v4; pay
  the one-time spawn re-tune.
- **One file per entity class, or one `entities.js`?** Four small classes
  could live in one file. Recommendation: one file each — the directory
  structure documents the design and entity files are likely to grow in
  v5+.
- **Should `GameScene` cache `parseLevel` output across restarts**, or
  re-parse each time? Re-parse is dead cheap at this size and avoids
  bugs from mutating shared entity state. Recommendation: re-parse on
  every `enter()`.
