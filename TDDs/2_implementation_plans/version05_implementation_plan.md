version 5 — implementation plan
===============================

Goal
----
Implement the v5 design: two levels, level layouts loaded from external
`.txt` files under `src/public/assets/levels/`, and level progression
(level 1 → level 2 → win). Built on the v4 vanilla-JS / Canvas 2D
codebase; gameplay, physics, and rendering are unchanged.

Locks in the v5 design's resolved decisions:
- Death restarts the **current** level (level index threaded through
  `LoseScene`).
- Level intro is a **separate `LevelIntroScene`**; auto-advances after
  ~1s, SPACE skips.
- HUD shows the level number.
- Malformed level files **fail loudly at load** (`parseLevel` throws).
- Short rows are **padded to 32 with `.`** on load + a console warning;
  over-long rows / unknown chars / missing `@` still fail.

---

Target structure (changes from v4)
----------------------------------

```
src/
├── js/
│   ├── main.js                      # add loadLevel() calls to the preload
│   ├── level.js                     # delete LEVEL_MAP; add splitLevel() + LEVELS
│   ├── core/
│   │   └── assets.js                # add loadLevel(), levels map, level() getter
│   └── scenes/
│       ├── title.js                 # SPACE → LevelIntroScene(0) (was GameScene)
│       ├── levelIntro.js            # NEW — "Level N" splash
│       ├── game.js                  # levelIndex ctor arg; progression + HUD
│       └── lose.js                  # carry levelIndex; retry → current level
└── public/assets/levels/
    ├── level1.txt                   # NEW — v4 LEVEL_MAP extracted verbatim
    └── level2.txt                   # NEW — new, harder layout
```

No changes to: `constants.js` (unless `LEVELS` is placed there — see
below), `core/game.js`, `core/scene.js`, `core/input.js`, `core/aabb.js`,
all `entities/*`, `scenes/win.js`, CSS, `index.html`.

---

Steps
-----

### 1. Create the level files

`src/public/assets/levels/level1.txt` — paste the exact 20 rows of the
current v4 `LEVEL_MAP` (the array literal contents, no quotes/commas),
one row per line, LF endings:
```
................................
................................
.........$.........$............
.......====.......====..........
................................
..$..........$..............$...
.===........====...........====.
................................
................................
.................$..............
...............=====............
................................
.......$.................$......
......====..............====....
................................
...............====.............
................................
.........^^^..........^^^.......
@...............................
################################
```
(20 rows × 32 cols — matches the current `level.js` `LEVEL_MAP`
verbatim, including the row-15 mid platform and row-17 spike positions.)

`src/public/assets/levels/level2.txt` — a new 32×20 layout, harder than
level 1: more spikes, longer gaps, a higher coin requiring a two-hop
route. Keep one `@` and a full `#` ground row. Tune in step 8 after
play-testing.

### 2. Rework `src/js/level.js`

Delete `LEVEL_MAP`. Add the manifest and a splitter; keep `parseLevel`
untouched.
```js
import { LEVEL_COLS } from "./constants.js";
// ... existing entity imports + parseLevel stay ...

export const LEVELS = ["level1", "level2"];   // load/order manifest

// Turn raw file text into the row array parseLevel expects.
// - splits on LF or CRLF
// - drops a trailing empty line (editors add one)
// - pads short rows to LEVEL_COLS with '.' (warns once per file)
// - throws if any row is longer than LEVEL_COLS
export function splitLevel(text, name = "level") {
  const rows = text.split(/\r?\n/);
  if (rows.length && rows[rows.length - 1] === "") rows.pop();
  let padded = false;
  const out = rows.map((row, i) => {
    if (row.length > LEVEL_COLS) {
      throw new Error(`${name}: row ${i} is ${row.length} cols (max ${LEVEL_COLS})`);
    }
    if (row.length < LEVEL_COLS) { padded = true; return row.padEnd(LEVEL_COLS, "."); }
    return row;
  });
  if (padded) console.warn(`${name}: short rows padded to ${LEVEL_COLS} cols`);
  return out;
}
```
`parseLevel` still throws on unknown characters and a missing `@`, so the
"fail loudly at load" decision needs no extra code here.

### 3. Extend `AssetLoader` (`src/js/core/assets.js`)

Mirror the existing sprite pattern:
```js
constructor() {
  this.sprites = {};
  this.sounds  = {};
  this.levels  = {};            // NEW
}

loadLevel(name, url) {
  return fetch(url)
    .then((r) => {
      if (!r.ok) throw new Error(`failed to load level ${name}: HTTP ${r.status}`);
      return r.text();
    })
    .then((text) => { this.levels[name] = text; return text; });
}

level(name) { return this.levels[name]; }
```

### 4. Preload levels in `src/js/main.js`

Add to the existing `Promise.all`:
```js
import { LEVELS } from "./level.js";
// ...
Promise.all([
  assets.loadSprite("bean",  "/assets/bean.png"),
  assets.loadSprite("coin",  "/assets/coin.png"),
  assets.loadSprite("spike", "/assets/spike.png"),
  assets.loadSound ("coin",  "/assets/coin.mp3"),
  ...LEVELS.map((n) => assets.loadLevel(n, `/assets/levels/${n}.txt`)),
]).then(() => { /* unchanged: build Game, setScene(TitleScene), start */ });
```
A missing/typo'd level file rejects the promise → nothing starts → loud
console error. That is the intended fail-at-load behaviour.

### 5. New scene `src/js/scenes/levelIntro.js`

```js
import { Scene } from "../core/scene.js";
import { CANVAS_W, CANVAS_H, COLOURS } from "../constants.js";
import { logEvent, setScene as logSetScene } from "../logger.js";
import { GameScene } from "./game.js";

const HOLD = 1.0;   // seconds before auto-advance

export class LevelIntroScene extends Scene {
  constructor(game, levelIndex) {
    super(game);
    this.levelIndex = levelIndex;
    this.elapsed = 0;
  }
  enter() {
    logSetScene("levelIntro");
    logEvent("scene:enter", { level: this.levelIndex + 1 });
  }
  update(dt) {
    this.elapsed += dt;
    if (this.elapsed >= HOLD || this.game.input.wasPressed("space")) {
      this.game.setScene(new GameScene(this.game, this.levelIndex));
    }
  }
  draw(ctx) {
    ctx.fillStyle = COLOURS.bg;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = COLOURS.accent;
    ctx.textAlign = "center";
    ctx.font = "bold 48px monospace";
    ctx.fillText(`Level ${this.levelIndex + 1}`, CANVAS_W / 2, CANVAS_H / 2);
  }
}
```

### 6. Update `src/js/scenes/game.js`

Constructor takes a level index; `enter()` resolves the level text;
the win path branches; lose paths carry the index.
```js
import { LEVELS, splitLevel, parseLevel } from "../level.js";
import { LevelIntroScene } from "./levelIntro.js";
// ... existing imports ...

export class GameScene extends Scene {
  constructor(game, levelIndex = 0) {
    super(game);
    this.levelIndex = levelIndex;
  }
  enter() {
    logSetScene("game");
    logEvent("scene:enter", { level: this.levelIndex + 1 });
    const name = LEVELS[this.levelIndex];
    const rows = splitLevel(this.game.assets.level(name), name);
    const lvl  = parseLevel(rows);
    this.player = lvl.player;
    this.platforms = lvl.platforms;
    this.coins = lvl.coins;
    this.spikes = lvl.spikes;
    this.score = 0;
    this.totalCoins = this.coins.length;
    logEvent("game:start", { level: this.levelIndex + 1, totalCoins: this.totalCoins });
  }
  // ...update(): on all coins collected...
  //   const next = this.levelIndex + 1;
  //   if (next < LEVELS.length) {
  //     logEvent("level:clear", { level: this.levelIndex + 1 });
  //     this.game.setScene(new LevelIntroScene(this.game, next));
  //   } else {
  //     logEvent("game:win", { score: this.score });
  //     this.game.setScene(new WinScene(this.game, this.score));
  //   }
  //
  // spike hit / fall:  new LoseScene(this.game, this.score, this.levelIndex)
  // R restart:         new GameScene(this.game, this.levelIndex)   // no intro on manual restart
}
```
HUD line in `draw()`:
```js
ctx.fillText(`coins: ${this.score}   level: ${this.levelIndex + 1}`, 12, 30);
```

### 7. Update `src/js/scenes/title.js` and `lose.js`

`title.js` — SPACE now starts the intro for level 0:
```js
import { LevelIntroScene } from "./levelIntro.js";
// update(): this.game.setScene(new LevelIntroScene(this.game, 0));
```

`lose.js` — carry the level index, retry straight back into that level
(fast retry, no intro):
```js
constructor(game, score, levelIndex) {
  super(game); this.score = score; this.levelIndex = levelIndex;
}
// update(): SPACE → this.game.setScene(new GameScene(this.game, this.levelIndex));
```
`win.js` is unchanged (SPACE → TitleScene).

### 8. Play-test and tune `level2.txt`

`npm run dev`, clear level 1, confirm the intro → level 2 → win flow.
Iterate on `level2.txt` purely as data — no code changes — until it's
"harder but landable" (same bar as v4's spike/jump tuning).

### 9. Update Playwright tests (`tests/game.spec.js`)

The title→game path now has an intro in between. Adjust the helper:
```js
async function startGame(page) {
  await page.locator("#game").click();
  await page.keyboard.press("Space");        // title → levelIntro
  await page.keyboard.press("Space");        // levelIntro → game (skip the hold)
  await page.waitForFunction(() => {
    const log = window.getGameLog ? window.getGameLog() : [];
    return log.some(e => e.type === "game:start");
  }, { timeout: 5_000 });
  await page.waitForTimeout(200);
}
```
Add one progression test: from level 1, walk/collect to trigger
`level:clear`, assert a second `game:start` with `data.level === 2`
appears. Keep it screenshot-light; assert on the log, which is the
reliable signal.

---

Verification
------------
- `npm run dev`: title → SPACE → "Level 1" splash → auto-advances after
  ~1s (or SPACE skips) → level 1 plays.
- Collecting every coin on level 1 shows "Level 2", then level 2 plays;
  HUD reads `level: 2`.
- Clearing level 2 → WinScene; SPACE → title.
- Dying on level 2 → LoseScene; SPACE retries **level 2** (not level 1).
- `R` mid-level restarts the same level with no intro.
- `grep -n "LEVEL_MAP" src/` returns nothing (hardcoded map fully removed).
- Editing `level2.txt` and reloading changes the level with no code edit.
- Deliberately corrupt a level file (unknown char, delete the `@`,
  over-long row) → game refuses to start, clear console error. Restore it.
- Make one row short on purpose → game runs, console warns about padding.
- `npm run build`; disable network; open `dist/index.html` → both levels
  load and play (Vite copies `public/assets/levels/` into `dist/`).
- All Playwright tests pass, including the new progression test.

---

Open questions / things to decide while implementing
----------------------------------------------------
- **`LEVELS` placement.** `level.js` (next to the parser) vs
  `constants.js` (all tunables together). Plan assumes `level.js`;
  flip only if it reads more naturally there.
- **Row-count validation.** `splitLevel` enforces max width but not row
  count. Both shipped levels are 20 rows; a 19- or 21-row file would
  still "work" (just shifts the playfield). Decide during step 2 whether
  to also assert `rows.length === LEVEL_ROWS` — leaning yes, for the same
  fail-loud reason as width, but it's not in the resolved decisions so
  confirm before adding.
- **Retry shows intro?** Plan routes `LoseScene` retry straight to
  `GameScene` (no "Level N" splash) for fast retry, matching v4's
  lose→game directness. The resolved decisions cover *advancing* into a
  level, not retrying one — flag if the splash-on-retry feels better in
  practice.
- **level2 difficulty.** Pure data tuning in step 8; no design
  implication, but note the final layout rationale in the commit message.
