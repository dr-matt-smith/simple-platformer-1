version 4 — implementation plan
===============================

Goal
----
Implement the v4 design: rebuild the platformer in **vanilla JavaScript** on a
**Canvas 2D** renderer, with Kaplay removed entirely. Scope is the MVP
single-screen platformer set out in the design — title screen, game scene,
win and lose screens, static platforms, single jump, coins and spikes.

Locks in the v4 design's open-question recommendations:
- Win → returns to title; Lose → restarts game scene directly.
- Audio: `HTMLAudioElement.cloneNode().play()` (simple, swap later if needed).
- `ctx.imageSmoothingEnabled = false` (crisp pixel sprites).
- All entities top-left anchored (simpler AABB; pay one-time spawn re-tune).
- One file per entity class.
- `parseLevel()` re-runs on every `GameScene.enter()` (no caching).

---

Target structure (changes from v3)
----------------------------------

```
src/
├── index.html                       # add <canvas id="game">, drop kaplay's #game div
├── css/
│   ├── layout.css                   # CSS letterbox replacement
│   └── game.css                     # mostly unchanged
└── js/
    ├── main.js                      # rewrite: load assets, build Game, run loop
    ├── constants.js                 # trim moving-platform values, add CANVAS_W/H, COLOURS
    ├── logger.js                    # unchanged
    ├── level.js                     # rewrite: smaller map + parseLevel(rows)
    ├── core/
    │   ├── game.js                  # NEW — Game class (loop + scene swap)
    │   ├── scene.js                 # NEW — Scene base class
    │   ├── input.js                 # NEW — Input (held + just-pressed)
    │   ├── assets.js                # NEW — AssetLoader (sprite + sound)
    │   └── aabb.js                  # NEW — rectsOverlap, resolveAxis
    ├── entities/
    │   ├── player.js                # NEW
    │   ├── platform.js              # NEW (covers ground + platform)
    │   ├── coin.js                  # NEW
    │   └── spike.js                 # NEW
    └── scenes/
        ├── title.js                 # NEW — replaces nothing in v3
        ├── game.js                  # rewrite as GameScene class
        ├── win.js                   # rewrite as WinScene class
        └── lose.js                  # rewrite as LoseScene class
```

Files **deleted**: none on disk — the v3 scene files are overwritten in place.

`package.json` change: remove `kaplay` from `dependencies`. Vite stays.

`src/public/assets/`: unchanged (`bean.png`, `coin.png`, `spike.png`,
`coin.mp3`, `sources.md`).

---

Steps
-----

### 1. Remove the Kaplay dependency

```bash
npm uninstall kaplay
```

Verify `package.json` no longer lists `kaplay` and that the only remaining
runtime dep section is empty (or removed). Commit at this point is optional;
the game will be broken until step 9+.

### 2. Update `src/index.html`

Kaplay mounted its canvas inside a `<div id="game">`. v4 owns the canvas
directly. Replace that container with:
```html
<canvas id="game" width="640" height="400"></canvas>
```
Keep header, controls legend, and footer markup. Keep CSS class hooks for
the wrapper.

### 3. Update `src/css/layout.css` for letterboxing

Kaplay's `letterbox: true` is gone. Replicate with CSS on the canvas:
```css
#game {
  display: block;
  margin: 0 auto;
  max-width: 100%;
  height: auto;             /* preserve 640:400 aspect ratio */
  image-rendering: pixelated; /* belt-and-braces with ctx.imageSmoothingEnabled=false */
  background: #181a20;
}
```
Confirm the canvas centres in its container and scales without distorting.

### 4. Rewrite `src/js/constants.js`

Drop unused v3 values, add v4-specific ones:
```js
export const CANVAS_W   = 640;
export const CANVAS_H   = 400;

export const TILE       = 20;
export const LEVEL_COLS = 32;          // 640 / 20
export const LEVEL_ROWS = 20;          // 400 / 20

export const SPEED      = 240;         // player horizontal px/s
export const JUMP_FORCE = 560;         // initial jump velocity (negative on apply)
export const GRAVITY    = 1600;        // px/s^2

export const COLOURS = {
  bg:            "#181a20",
  ground:        "#363c48",
  platform:      "#525a6c",
  platformLine:  "#222630",
  text:          "#ecebe6",
};
```
Removed (no longer used): `MOVE_SPEED`, `PATROL_RANGE_X`, `LIFT_RANGE_Y`.

### 5. Build `src/js/core/aabb.js`

Tiny module — two pure helpers:
```js
export function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x &&
         a.y < b.y + b.h && a.y + a.h > b.y;
}

// Resolve the smallest push on one axis. Used after moving the player
// on one axis at a time. Returns the corrected coordinate on that axis.
export function resolveAxis(player, solid, axis /* "x" | "y" */) {
  if (!rectsOverlap(player, solid)) return null;
  if (axis === "x") {
    return player.x + player.w / 2 < solid.x + solid.w / 2
      ? solid.x - player.w        // hit from the left → push left
      : solid.x + solid.w;        // hit from the right → push right
  } else {
    return player.y + player.h / 2 < solid.y + solid.h / 2
      ? solid.y - player.h        // hit from above → push up (landing)
      : solid.y + solid.h;        // hit from below → push down (head bump)
  }
}
```
Caller decides what to do with the returned coordinate (and which axis was
collided on — landing = grounded; head bump = zero vy).

### 6. Build `src/js/core/input.js`

```js
export class Input {
  constructor() {
    this.held = new Set();
    this.pressed = new Set();      // just-pressed this frame
    window.addEventListener("keydown", (e) => {
      const k = normalise(e.key);
      if (!this.held.has(k)) this.pressed.add(k);
      this.held.add(k);
    });
    window.addEventListener("keyup", (e) => {
      this.held.delete(normalise(e.key));
    });
  }
  isDown(key)     { return this.held.has(key); }
  wasPressed(key) { return this.pressed.has(key); }
  endFrame()      { this.pressed.clear(); }
}

function normalise(k) {
  if (k === " ") return "space";
  if (k === "ArrowLeft")  return "left";
  if (k === "ArrowRight") return "right";
  if (k === "ArrowUp")    return "up";
  return k.toLowerCase();
}
```
Note browser `keydown` auto-repeats while held — guarding with `held.has`
ensures `pressed` is only true on the genuine first edge.

### 7. Build `src/js/core/assets.js`

```js
export class AssetLoader {
  constructor() {
    this.sprites = {};
    this.sounds  = {};
  }
  loadSprite(name, url) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload  = () => { this.sprites[name] = img; res(img); };
      img.onerror = rej;
      img.src = url;
    });
  }
  loadSound(name, url) {
    const audio = new Audio(url);
    this.sounds[name] = audio;
    // Audio elements don't need awaiting for "loaded enough to play"; the
    // browser will buffer in time. Return a resolved promise for symmetry.
    return Promise.resolve(audio);
  }
  play(name, { volume = 1 } = {}) {
    const src = this.sounds[name];
    if (!src) return;
    const clone = src.cloneNode();    // allows overlap on rapid pickups
    clone.volume = volume;
    clone.play().catch(() => {});     // ignore autoplay-policy rejections
  }
  sprite(name) { return this.sprites[name]; }
}
```

### 8. Build `src/js/core/scene.js`

Tiny base class — most methods are no-ops that subclasses override.
```js
export class Scene {
  constructor(game) { this.game = game; }
  enter() {}
  exit() {}
  update(dt) {}
  draw(ctx) {}
}
```
Why a class at all rather than plain objects? It documents the API (which
methods scenes implement), and inheritance lets us add shared helpers
later without rewriting every scene.

### 9. Build `src/js/core/game.js`

Owns the loop and the current scene.
```js
import { CANVAS_W, CANVAS_H } from "../constants.js";

export class Game {
  constructor({ canvas, assets, input }) {
    this.canvas = canvas;
    this.ctx    = canvas.getContext("2d");
    this.ctx.imageSmoothingEnabled = false;
    this.assets = assets;
    this.input  = input;
    this.scene  = null;
  }
  setScene(sceneInstance) {
    if (this.scene) this.scene.exit();
    this.scene = sceneInstance;
    this.scene.enter();
  }
  start() {
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min((now - last) / 1000, 1/30);
      last = now;
      this.scene.update(dt);
      this.ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
      this.scene.draw(this.ctx);
      this.input.endFrame();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}
```

### 10. Build entity classes

All entities expose `{ x, y, w, h }` so AABB helpers see them as plain
rectangles. Each has `draw(ctx, assets)`. The player additionally has
`update(dt, scene)`.

**`entities/platform.js`** — also covers ground tiles via a `kind` flag.
```js
import { TILE, COLOURS } from "../constants.js";
export class Platform {
  constructor(x, y, w, h, kind = "platform") {
    Object.assign(this, { x, y, w, h, kind });
  }
  draw(ctx) {
    ctx.fillStyle = this.kind === "ground" ? COLOURS.ground : COLOURS.platform;
    ctx.fillRect(this.x, this.y, this.w, this.h);
    if (this.kind === "platform") {
      ctx.strokeStyle = COLOURS.platformLine;
      ctx.lineWidth = 2;
      ctx.strokeRect(this.x + 1, this.y + 1, this.w - 2, this.h - 2);
    }
  }
}
```

**`entities/coin.js`** — sprite, collected flag set true on pickup so the
scene can filter it out.
```js
import { TILE } from "../constants.js";
export class Coin {
  constructor(x, y) {
    Object.assign(this, { x, y, w: TILE, h: TILE, collected: false });
  }
  draw(ctx, assets) {
    ctx.drawImage(assets.sprite("coin"), this.x, this.y, this.w, this.h);
  }
}
```

**`entities/spike.js`** — same pattern, no `collected` flag.

**`entities/player.js`** — the meatiest entity.
```js
import { SPEED, JUMP_FORCE, GRAVITY, TILE } from "../constants.js";
import { rectsOverlap, resolveAxis } from "../core/aabb.js";

export class Player {
  constructor(x, y) {
    Object.assign(this, { x, y, w: TILE, h: TILE });
    this.vx = 0; this.vy = 0;
    this.onGround = false;
  }
  update(dt, scene) {
    const input = scene.game.input;
    this.vx = 0;
    if (input.isDown("left"))  this.vx = -SPEED;
    if (input.isDown("right")) this.vx =  SPEED;

    if ((input.wasPressed("space") || input.wasPressed("up")) && this.onGround) {
      this.vy = -JUMP_FORCE;
      this.onGround = false;
    }

    this.vy += GRAVITY * dt;

    // Horizontal sweep
    this.x += this.vx * dt;
    for (const p of scene.platforms) {
      const corrected = resolveAxis(this, p, "x");
      if (corrected !== null) this.x = corrected;
    }

    // Vertical sweep
    this.y += this.vy * dt;
    this.onGround = false;
    for (const p of scene.platforms) {
      const corrected = resolveAxis(this, p, "y");
      if (corrected !== null) {
        this.y = corrected;
        if (this.vy > 0) this.onGround = true;
        this.vy = 0;
      }
    }
  }
  draw(ctx, assets) {
    ctx.drawImage(assets.sprite("bean"), this.x, this.y, this.w, this.h);
  }
}
```
Note `scene.platforms` is the combined ground + platforms array — both are
solid for collision purposes.

### 11. Rewrite `src/js/level.js`

New 32-wide map (single screen) plus a parser. Map sketch:
```js
export const LEVEL_MAP = [
  "................................",  // 0
  "................................",  // 1
  ".........$.........$............",  // 2
  ".......====.......====..........",  // 3
  "................................",  // 4
  "..$..........$..............$...",  // 5
  ".===........===............===..",  // 6
  "................................",  // 7
  "................................",  // 8
  ".................$..............",  // 9
  "...............=====............",  // 10
  "................................",  // 11
  "................................",  // 12
  "................................",  // 13
  "................................",  // 14
  "................................",  // 15
  "................................",  // 16
  "..........^^^.........^^^.......",  // 17
  "................................",  // 18
  "@...............................",  // 19 (player sits on ground row)
  "################################",  // 20 — wait, this is row 20 → off-canvas
];
```
**Important:** with `LEVEL_ROWS = 20` (0..19), the ground row must be **row 19**
and `@` goes one row above. Adjust the sketch above when finalising —
target shape is "20 rows total, last row is ground (`#`), player spawns on
row 18 above the ground."

`parseLevel(rows)`:
```js
import { TILE } from "./constants.js";
import { Player }   from "./entities/player.js";
import { Platform } from "./entities/platform.js";
import { Coin }     from "./entities/coin.js";
import { Spike }    from "./entities/spike.js";

export function parseLevel(rows) {
  const out = { player: null, platforms: [], coins: [], spikes: [] };
  for (let r = 0; r < rows.length; r++) {
    for (let c = 0; c < rows[r].length; c++) {
      const ch = rows[r][c];
      const x = c * TILE, y = r * TILE;
      switch (ch) {
        case "@": out.player = new Player(x, y); break;
        case "#": out.platforms.push(new Platform(x, y, TILE, TILE, "ground")); break;
        case "=": out.platforms.push(new Platform(x, y, TILE, 14, "platform")); break;
        case "$": out.coins.push(new Coin(x, y)); break;
        case "^": out.spikes.push(new Spike(x, y)); break;
        case ".": break;
      }
    }
  }
  if (!out.player) throw new Error("level has no @ spawn");
  return out;
}
```

### 12. Build `scenes/title.js`

```js
import { Scene } from "../core/scene.js";
import { CANVAS_W, CANVAS_H, COLOURS } from "../constants.js";
import { GameScene } from "./game.js";

export class TitleScene extends Scene {
  update() {
    if (this.game.input.wasPressed("space")) {
      this.game.setScene(new GameScene(this.game));
    }
  }
  draw(ctx) {
    ctx.fillStyle = COLOURS.bg;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = COLOURS.text;
    ctx.textAlign = "center";
    ctx.font = "bold 40px monospace";
    ctx.fillText("Simple Platformer", CANVAS_W / 2, 110);
    ctx.font = "20px monospace";
    ctx.fillText("Arrows: move    Space / Up: jump    R: restart", CANVAS_W / 2, 200);
    ctx.fillText("Collect all coins. Avoid spikes.",                CANVAS_W / 2, 230);
    ctx.font = "bold 24px monospace";
    ctx.fillText("Press SPACE to start", CANVAS_W / 2, 320);
  }
}
```

### 13. Build `scenes/game.js`

```js
import { Scene } from "../core/scene.js";
import { CANVAS_W, CANVAS_H, COLOURS } from "../constants.js";
import { LEVEL_MAP, parseLevel } from "../level.js";
import { rectsOverlap } from "../core/aabb.js";
import { logEvent, setScene as logSetScene } from "../logger.js";
import { WinScene  } from "./win.js";
import { LoseScene } from "./lose.js";

export class GameScene extends Scene {
  enter() {
    logSetScene("game");
    logEvent("scene:enter");
    const lvl = parseLevel(LEVEL_MAP);
    this.player    = lvl.player;
    this.platforms = lvl.platforms;
    this.coins     = lvl.coins;
    this.spikes    = lvl.spikes;
    this.score     = 0;
    this.totalCoins = this.coins.length;
    logEvent("game:start", { totalCoins: this.totalCoins });
  }
  update(dt) {
    this.player.update(dt, this);

    // Coin pickups
    for (const c of this.coins) {
      if (!c.collected && rectsOverlap(this.player, c)) {
        c.collected = true;
        this.score++;
        this.game.assets.play("coin", { volume: 0.4 });
        logEvent("coin:pickup", { score: this.score, totalCoins: this.totalCoins });
        if (this.score === this.totalCoins) {
          logEvent("game:win", { score: this.score });
          this.game.setScene(new WinScene(this.game, this.score));
          return;
        }
      }
    }

    // Spike hit
    for (const s of this.spikes) {
      if (rectsOverlap(this.player, s)) {
        logEvent("game:lose", { reason: "spike", score: this.score });
        this.game.setScene(new LoseScene(this.game, this.score));
        return;
      }
    }

    // Fall off bottom
    if (this.player.y > CANVAS_H + 50) {
      logEvent("game:lose", { reason: "fall", score: this.score });
      this.game.setScene(new LoseScene(this.game, this.score));
      return;
    }

    // Restart
    if (this.game.input.wasPressed("r")) {
      logEvent("input:restart");
      this.game.setScene(new GameScene(this.game));
    }
  }
  draw(ctx) {
    ctx.fillStyle = COLOURS.bg;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    for (const p of this.platforms) p.draw(ctx);
    for (const c of this.coins)  if (!c.collected) c.draw(ctx, this.game.assets);
    for (const s of this.spikes) s.draw(ctx, this.game.assets);
    this.player.draw(ctx, this.game.assets);

    // HUD
    ctx.fillStyle = COLOURS.text;
    ctx.font = "bold 24px monospace";
    ctx.textAlign = "left";
    ctx.fillText(`coins: ${this.score}`, 12, 30);
  }
}
```

### 14. Build `scenes/win.js` and `scenes/lose.js`

Both take a final score in the constructor. They draw a message and route
`SPACE` per the locked recommendation: **win → title**, **lose → new game**.
```js
// win.js
import { Scene } from "../core/scene.js";
import { CANVAS_W, CANVAS_H, COLOURS } from "../constants.js";
import { TitleScene } from "./title.js";

export class WinScene extends Scene {
  constructor(game, score) { super(game); this.score = score; }
  update() {
    if (this.game.input.wasPressed("space")) {
      this.game.setScene(new TitleScene(this.game));
    }
  }
  draw(ctx) {
    ctx.fillStyle = COLOURS.bg; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = COLOURS.text; ctx.textAlign = "center";
    ctx.font = "bold 48px monospace";
    ctx.fillText("YOU WIN", CANVAS_W / 2, 160);
    ctx.font = "24px monospace";
    ctx.fillText(`coins: ${this.score}`, CANVAS_W / 2, 220);
    ctx.fillText("Press SPACE for title", CANVAS_W / 2, 300);
  }
}
```
`lose.js` is identical except for the title text ("YOU LOSE") and that
SPACE goes to `new GameScene(this.game)` instead of `TitleScene`.

### 15. Rewrite `src/js/main.js`

```js
import "../css/layout.css";
import "../css/game.css";
import { CANVAS_W, CANVAS_H } from "./constants.js";
import { Game }        from "./core/game.js";
import { Input }       from "./core/input.js";
import { AssetLoader } from "./core/assets.js";
import { TitleScene }  from "./scenes/title.js";
import { logEvent }    from "./logger.js";

const canvas = document.getElementById("game");
canvas.width  = CANVAS_W;
canvas.height = CANVAS_H;

const assets = new AssetLoader();
const input  = new Input();

Promise.all([
  assets.loadSprite("bean",  "/assets/bean.png"),
  assets.loadSprite("coin",  "/assets/coin.png"),
  assets.loadSprite("spike", "/assets/spike.png"),
  assets.loadSound ("coin",  "/assets/coin.mp3"),
]).then(() => {
  const game = new Game({ canvas, assets, input });
  game.setScene(new TitleScene(game));
  game.start();
  logEvent("session:start", { ua: navigator.userAgent });
});
```

### 16. Adjust Playwright tests

```bash
ls tests/
```
For each test, check what it asserts. Likely failures:
- Tests that wait for kaplay-injected DOM (`#game canvas` is now just
  `#game` since the canvas *is* the element with that id).
- Tests that read kaplay event names or globals.

Update DOM selectors and key-press dispatch as needed. Keep screenshot
tests if any — they verify visual parity.

### 17. First dev-server run + tuning

```bash
npm run dev
```
Open `http://localhost:5173`. Expect to tune:
- **Spawn y** — top-left anchoring vs v3's centre anchoring means `@` lands
  the player roughly half a tile higher than v3. Adjust `@` row in
  `LEVEL_MAP` until the player stands cleanly on the ground.
- **Sprite sizes** — `drawImage` calls pass `(x, y, TILE, TILE)`. If a
  sprite (esp. spike) looks squashed, change to its native aspect or pre-pad
  in the recipe.
- **Jump feel** — `JUMP_FORCE = 560`, `GRAVITY = 1600`. If the single jump
  can't reach the higher platforms, tune the level data first, gravity
  second.

---

Verification
------------
- `npm run dev` serves at `http://localhost:5173`; title screen shows the
  game name, controls, and "Press SPACE to start".
- SPACE on title → game scene with bean visible on the ground row.
- Arrow keys move bean left/right; SPACE/Up jumps; jumping mid-air does
  nothing (single jump only).
- Bean collides solidly with platforms and ground — can stand, walk into
  walls without phasing, jump up and bonk head.
- Each coin disappears on touch; coin sound plays.
- Touching a spike → lose screen with final score.
- Falling off the bottom of the canvas → lose screen.
- `R` while playing restarts the level.
- All coins collected → win screen. SPACE on win → title.
- SPACE on lose → new game (instant retry).
- `npm run build` succeeds; `dist/` contains the assets folder.
- **Offline test**: disable network, reload, game still plays end-to-end.
- `package.json` has no `kaplay` dependency. `grep -r "kaplay" src/` returns
  nothing.
- Existing screenshot / DOM tests pass (or are updated and pass).

---

Open questions / things to decide while implementing
----------------------------------------------------
- **Sprite dimensions vs TILE.** Kaplay scaled `bean.png` (~32×32) to its
  natural size and used centre anchoring. In v4 we force size to `TILE`
  (20px). The bean might look pinched. If so: either keep `w=h=TILE` for
  collision but pass `(x - pad, y - pad, TILE + pad*2, TILE + pad*2)` to
  `drawImage` for a slightly larger visual, or bump `TILE` to 24 and adjust
  the map width math.
- **Spike collision shape.** The sprite is a triangle; an AABB is generous.
  v3 used a tighter `area()`. For v4 MVP, AABB is fine — the player who
  touches the box around a spike has fairly committed to it. Revisit if
  playtesting feels unfair.
- **Ground row vs canvas bottom.** With `LEVEL_ROWS = 20` and the ground on
  row 19, the ground occupies y=380..399. The player's "fall off" check
  triggers at `y > 450`. If the player can clip into the ground at high
  vy, the per-axis resolution should still catch it — but watch for
  tunneling at low frame rates (the `dt` clamp helps).
- **Audio unlock.** First sound plays after the player presses SPACE on the
  title screen, which counts as a user gesture in all major browsers.
  Should still verify in Safari, which is the strictest.
- **Logger event names.** v3 emitted `input:jump` with a `kind` of
  `ground`/`double`/`ignored`. v4 has no double jump — keep emitting
  `input:jump` (without `kind`) or drop the `kind` field entirely?
  Recommendation: drop the field; downstream analytics scripts (if any)
  should treat missing as "ground". Note this in the commit message.
- **CSS letterbox vs fixed-size canvas.** `height: auto` + `max-width:100%`
  scales the canvas down on narrow viewports, which can blur sprites even
  with `image-rendering: pixelated`. If that's distracting, swap to a
  fixed `width: 640px; height: 400px` and let the page scroll on tiny
  viewports.
