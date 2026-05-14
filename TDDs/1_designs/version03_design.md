version 3 — design
==================

Goal
----
Push the v2 platformer further into "real Kaplay" territory by adopting three
idiomatic Kaplay features from the v1 "things to try" list. Visuals, level
authoring, and platform behaviour all level up; the core gameplay (collect
coins, dodge spikes, win/lose, double-jump, `R` to restart) stays the same.

Core features
-------------

### 1. Moving platforms

- At least **two** of the floating platforms move on a fixed pattern.
- Movement is implemented with a `pos` mutation inside an `onUpdate` callback —
  *not* a tween, so Kaplay's `body()` carrying behaviour kicks in and Bean
  rides them naturally.
- Movement patterns:
  - **Horizontal patrol** — one platform slides left/right between two x
    bounds, reversing at each end.
  - **Vertical lift** — one platform oscillates between two y values
    (sine wave or simple back-and-forth).
- Each moving platform stores its own `dir`, `speed`, and bounds; logic is
  per-object so adding more later is trivial.
- Static platforms still exist — at least one platform stays put for
  contrast and to anchor jump puzzles.

### 2. Sprites instead of coloured shapes

- Replace `circle(8)` coins with `sprite("coin")`.
- Replace the spike `rect(20, 20)` with `sprite("spike")`.
- Optionally replace platforms/ground with a tile sprite (decide during
  implementation — see open question).
- All sprites loaded via `loadSprite()` in `main.js`, files placed in
  `src/public/assets/` so the game continues to run fully offline.
- Each sprite added to `src/public/assets/sources.md` with origin URL and
  licence.

### 3. ASCII-map level via `addLevel`

- The level layout is defined as an array of strings, one row per line,
  passed to `addLevel(rows, { tileWidth, tileHeight, tiles: { ... } })`.
- Each character maps to a component recipe — e.g. `#` → ground tile,
  `=` → platform, `@` → player spawn, `$` → coin, `^` → spike, `>` /
  `<` → moving platform markers.
- The level is **larger than the canvas** — at least 1.5× the visible area
  in width — so the camera has something to follow (see camera section).
- All hand-placed coordinates from v2 (`coinSpots`, `platforms`, spike pos,
  player spawn) are deleted; the level is the single source of truth.

Supporting features (knock-on changes from the core three)
----------------------------------------------------------

### Camera follow

Once the level is wider than the canvas, a static view doesn't work. Add:
```js
player.onUpdate(() => { camPos(player.pos); });
```
Clamp on world bounds so the camera doesn't drift past the edges.

### Score HUD stays pinned

The score label already uses `fixed()` + `z(100)` in v2; that keeps working
under a moving camera with no change.

Non-goals (out of scope for v3)
-------------------------------
- New gameplay mechanics (no enemies, no power-ups, no checkpoints).
- Multiple levels / level progression — still one screen of content, just bigger.
- Sound/music beyond the existing coin pickup sound.
- Animated sprites (frame animation) — static sprites are fine for v3.
- Mobile / touch controls.
- Persistence (high scores).

Visual / UX requirements
------------------------
- Maintain the v2 page chrome (header, controls legend, footer) unchanged.
- Game canvas still 640 × 400, letterboxed.
- Moving platforms visually distinguishable from static ones (different
  colour tint or a subtle outline) so the player can plan jumps.
- All asset attribution preserved in `sources.md`.

Technical constraints
---------------------
- Same toolchain as v2: Vite + Kaplay, code under `/src`.
- All assets local — no new CDN dependencies.
- Game still passes the "offline test" — disable network and reload, game
  still plays.

Architecture notes
------------------
- `scenes/game.js` shrinks substantially: hand-placed `add([...])` calls for
  coins/platforms/spike/player are replaced by a single `addLevel(...)` call
  plus the level data.
- The `tiles` map in the level config is the new place where component
  recipes live — that's where the previous v2 code's component lists end up.
- Moving-platform behaviour lives in the `tiles` recipe for the moving-platform
  characters — its `onUpdate` is registered when each tile is instantiated.

Open questions / things to decide during implementation
-------------------------------------------------------
- **Coin/spike art:** reuse kaplay's demo assets (kaplay ships a coin sprite
  in its examples) or pick from a free CC0 asset pack? Recommendation: try
  kaplay's hosted demo assets first (`/sounds`, `/sprites/*`) — same
  provenance as `bean.png`, simpler `sources.md`.
- **Platform/ground sprites:** stay coloured rects, or use a tile sprite?
  Recommendation: stay coloured for v3 — keeps the visual contrast simple,
  and `addLevel` works just as well with rect-based tiles.
- **Level dimensions:** one screen high × 2 screens wide? Or taller? Recommendation:
  ~2 screens wide, 1 screen tall — keeps the platformer feel without needing vertical camera.
- **Moving platform indicator:** colour tint, blinking outline, or motion is
  enough on its own? Recommendation: lighter colour + thicker outline — read at a glance.
