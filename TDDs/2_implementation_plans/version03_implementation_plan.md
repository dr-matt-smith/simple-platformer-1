version 3 — implementation plan
===============================

Goal
----
Implement the v3 design: ASCII-map levels via `addLevel`, sprite-based coins
and spikes, two moving platforms with body-carry, and a camera that follows
the player. Same Vite + Kaplay toolchain as v2.

Locks in the v3 design's open-question recommendations:
- Coin/spike art sourced from kaplay's demo assets (same provenance as `bean.png`).
- Ground and platforms remain coloured `rect()`s, not sprites.
- Level is ~2 screens wide × 1 screen tall.
- Moving platforms indicated by a lighter colour + thicker outline.

---

Target structure (changes from v2)
----------------------------------

```
src/
├── js/
│   ├── main.js                    # add new loadSprite calls
│   ├── constants.js               # add TILE, MOVE_SPEED, LEVEL_WIDTH bounds
│   ├── level.js                   # NEW — exports the ASCII rows and the tile recipes
│   └── scenes/
│       └── game.js                # heavy refactor — addLevel + camera + moving logic
└── public/assets/
    ├── coin.png                   # NEW
    ├── spike.png                  # NEW
    ├── bean.png                   # (existing)
    ├── coin.mp3                   # (existing)
    └── sources.md                 # add the two new sprites
```

No changes to: `index.html`, CSS files, win/lose scenes, vite.config.js, package.json.

---

Steps
-----

### 1. Download new sprite assets
Both sprites come from kaplay's demos site so attribution stays simple:
- `coin.png` — `curl -o src/public/assets/coin.png https://play.kaplayjs.com/coin.png`
- `spike.png` — try `https://play.kaplayjs.com/spike.png`; if that 404s, fall
  back to whatever the kaplay GitHub `examples/assets/sprites/` folder uses
  (record the exact URL in `sources.md`).

Verify file types after download (`file src/public/assets/*.png`).

### 2. Update `src/public/assets/sources.md`
Append two new entries in the same format as `bean.png` — source URL,
description, licence pointer.

### 3. Add new constants in `src/js/constants.js`
```js
export const TILE        = 20;            // ASCII grid cell size in px
export const MOVE_SPEED  = 80;            // moving-platform speed (px/s)
export const LEVEL_COLS  = 64;            // = 2 × canvas width / TILE
export const LEVEL_ROWS  = 20;            // = canvas height / TILE
```

### 4. Create `src/js/level.js`
Two exports:

**a) `LEVEL_MAP`** — an array of 20 strings, each 64 chars wide. Sketch:

| Char | Meaning                          | Recipe (in tiles map)              |
| ---- | -------------------------------- | ---------------------------------- |
| `#`  | ground (solid block)             | rect(TILE, TILE), area(), body(static), dark colour |
| `=`  | static platform tile             | rect(TILE, 14), area(), body(static), mid colour |
| `<`  | horizontal-patrol platform tile  | rect(TILE, 14), area(), body(static), light colour + outline, custom onUpdate |
| `\|` | vertical-lift platform tile      | rect(TILE, 14), area(), body(static), light colour + outline, custom onUpdate |
| `$`  | coin                             | sprite("coin"), area(), anchor("center"), tag "coin" |
| `^`  | spike                            | sprite("spike"), area(), anchor("bot"), tag "spike" |
| `@`  | player spawn marker              | empty tile — game.js reads its position then doesn't render |

Example layout (compressed — the real file will be 20 rows of 64 chars):
```
................................................................
................................................................
............$..............$.....................$..............
..........===..............===...................===............
.......$........................................................
......===........................................................
@......................<<<<........$......||||..................
=====..................................==.......................
.........^.........................^........................^...
################################################################
```
(actual layout fills 20 rows; the above is illustrative)

**b) `tileRecipes`** — a function or object passed to `addLevel`'s `tiles`
option. Each key is a character; each value is a function returning a
component list. Moving-platform recipes include an `onUpdate` that mutates
`pos.x` or `pos.y` and reverses `dir` at bounds:
```js
"<": () => [
  rect(TILE, 14),
  area(),
  body({ isStatic: true }),
  color(140, 150, 175),
  outline(3, rgb(34, 38, 48)),
  {
    dir: 1,
    minX: null, maxX: null,   // set on first frame from spawn pos
    update() {
      if (this.minX === null) {
        this.minX = this.pos.x - 60;
        this.maxX = this.pos.x + 60;
      }
      this.pos.x += this.dir * MOVE_SPEED * dt();
      if (this.pos.x >= this.maxX || this.pos.x <= this.minX) this.dir *= -1;
    },
  },
],
```
Vertical version is the same with `pos.y` and `minY`/`maxY`.

Why `body({ isStatic: true })` on moving platforms: Kaplay's `body()` with
static-but-mutating-position is exactly how its physics carries riding
entities. **Do not** use a tween — it bypasses body integration.

### 5. Refactor `src/js/scenes/game.js`
Delete from v2:
- `platforms` array + the `for (const [x, y, w] of platforms)` loop
- `coinSpots` array + the coin loop
- The hand-placed spike `add([...])`
- The ground `add([...])`
- The player `add([sprite("bean"), pos(80, 200), ...])`

Replace with:
```js
import { LEVEL_MAP, tileRecipes } from "../level.js";
import { TILE } from "../constants.js";

// inside scene("game", () => { ... })
const level = addLevel(LEVEL_MAP, {
  tileWidth: TILE,
  tileHeight: TILE,
  tiles: tileRecipes,
});

const player = level.get("player")[0];   // recipe for "@" tags the player
```

Keep unchanged:
- `let jumpsLeft = 1;` and `player.onGround(...)` reset.
- Input handlers (`onKeyDown` left/right, `onKeyPress` space + r).
- `player.onCollide("coin", ...)` and `player.onCollide("spike", ...)`.
- The fall-off-the-world check.
- The `scoreLabel` HUD (`fixed()` keeps it pinned under the camera).

**Coin count:** instead of `coinSpots.length`, compute total coins once at scene
start: `const totalCoins = level.get("coin").length;` and compare against that.

### 6. Add camera follow
After the level + player are added:
```js
player.onUpdate(() => {
  const clampedX = Math.max(width() / 2, Math.min(player.pos.x, LEVEL_COLS * TILE - width() / 2));
  camPos(clampedX, height() / 2);
});
```
- X follows the player, clamped to the world bounds.
- Y stays fixed at the canvas centre (vertical scrolling not needed for v3).

### 7. Update `src/js/main.js` — load new sprites
After the existing `loadSprite("bean", ...)`:
```js
loadSprite("coin",  "/assets/coin.png");
loadSprite("spike", "/assets/spike.png");
```
Sprite sizes will likely differ from the v2 `circle(8)` / `rect(20, 20)`
visuals — adjust the tile recipes' anchor and any visual offsets after
running the dev server and seeing the result. May need a small `scale()`
on the sprite component if it's bigger than expected.

### 8. Quick adjustments after first dev-server run
After `npm run dev`, expect to tune:
- **Player spawn:** if `@` lands the player overlapping a wall, nudge the
  level data, not the player position.
- **Sprite scale / anchor:** spike especially — its hitbox should match its
  visible point, so `anchor("bot")` + maybe `area({ shape: new Rect(...) })`.
- **Moving platform speed / range:** start values are educated guesses; tune
  for "feels challenging but landable."

---

Verification
------------
- `npm run dev` opens at http://localhost:5173 and the game plays.
- The camera follows the player as they move right past the canvas-width mark.
- Both moving platforms move on their own paths; Bean rides them when standing
  on top (carrying behaviour from `body()` is the proof).
- Coins are rendered as the sprite, not orange circles. Spike is a sprite,
  not a red square.
- All coins still collectible; touching a spike still triggers lose; falling
  off bottom still triggers lose.
- `npm run build` produces `/dist` containing the new sprite files in
  `dist/assets/`.
- **Offline test:** disable network, reload — game still loads and plays.
- `sources.md` lists all four media files with origin URLs.

---

Open questions / things to decide while implementing
----------------------------------------------------
- **Spike sprite availability:** the exact kaplay-hosted URL for `spike.png`
  is unverified. Plan A: try `play.kaplayjs.com/spike.png`. Plan B: grab from
  kaplay's GitHub examples folder. Plan C: ship a 20×20 red triangle PNG drawn
  in any tool. Pick during step 1 based on what actually works.
- **Tile size:** 20px chosen so 1 canvas height = 20 rows (round number).
  If sprites look chunky, drop to 16 (canvas height 400 → 25 rows).
- **Level data ergonomics:** if hand-editing a 20×64 string array gets
  painful, consider storing each row as `"...".padEnd(LEVEL_COLS, ".")` so
  the source stays readable. Decide once we see the actual file.
- **Single-tile vs multi-tile platforms:** the recipe sketch above makes each
  `<` a separate 20px-wide platform — so `<<<<` becomes four adjacent moving
  platforms moving in unison. That's fine visually but four bodies are
  thinner than one wide body. Alternative: spawn a single wider platform on
  the *first* `<` of a run and skip the others. Decide once we see how it plays.
