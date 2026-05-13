version 1 — implementation plan
===============================

Goal
----
Build the single-file Kaplay platformer described in
`TDDs/1_designs/version01_design.md`. One `index.html`, no build step.

Tooling: **none** — just a text editor and a browser.

---

Target structure
----------------

```
kaplay1_simple_platformer/
└── index.html        # everything: markup + styles + game code
```

---

Steps
-----

### 1. Scaffold `index.html`
- `<!DOCTYPE html>`, `<html lang="en">`, standard meta tags, page title.
- In `<head>`, add the Kaplay CDN script:
  ```html
  <script src="https://unpkg.com/kaplay@3001/dist/kaplay.js"></script>
  ```

### 2. Add page chrome (CSS in `<style>`)
- CSS variables for `--bg`, `--ink`, `--muted`, `--accent`.
- Dark background, monospace font stack, centred flex column layout.
- Style for `<header>` (title + subtitle), `#game` container (border + shadow),
  `.controls` (kbd chips), and `<footer>`.

### 3. Add page markup (`<body>`)
- `<header>` with the game title.
- `<div id="game"></div>` — Kaplay will inject the canvas here.
- `.controls` block listing the key bindings.
- `<footer>` with a short note.

### 4. Initialize Kaplay
In a single `<script>` block at the bottom of `<body>`:
```js
kaplay({
  width: 640,
  height: 400,
  background: [24, 26, 32],
  root: document.getElementById("game"),
  letterbox: true,
  crisp: true,
});
```

### 5. Load assets
```js
loadSprite("bean", "https://play.kaplayjs.com/bean.png");
loadSound("coin",  "https://play.kaplayjs.com/sounds/score.mp3");
```

### 6. Set physics constants
```js
const SPEED      = 240;
const JUMP_FORCE = 560;
const GRAVITY    = 1600;
setGravity(GRAVITY);
```

### 7. Build `scene("game", …)`
In order:
- **Player**: `add([sprite("bean"), pos(80, 200), area(), body({jumpForce: JUMP_FORCE}), anchor("center"), "player"])`.
- **Double-jump bookkeeping**: `let jumpsLeft = 1; player.onGround(() => { jumpsLeft = 1; });`
- **Ground**: full-width static `rect` at the bottom, tagged `"ground"`.
- **Platforms**: loop over a list of `[x, y, w]` triples, each `add([rect(w, 14), pos(x, y), area(), body({isStatic: true}), …])`.
- **Coins**: loop over a list of `[x, y]` pairs, each `add([circle(8), pos(x, y), area(), anchor("center"), …, "coin"])`.
- **Spike**: one `add([rect(20, 20), pos(280, height() - 60), area(), anchor("bot"), rotate(45), …, "spike"])`.
- **Score HUD**: `add([text("coins: 0", …), pos(12, 10), fixed(), z(100)])`.

### 8. Input handlers
- `onKeyDown("left", () => player.move(-SPEED, 0));` and equivalent for `"right"`.
- `onKeyPress("space", …)` — if grounded, normal jump; else if `jumpsLeft > 0`, weaker mid-air jump, decrement.
- `onKeyPress("r", () => go("game"));` — restart.

### 9. Collision and lose-condition handlers
- `player.onCollide("coin", coin => { destroy(coin); score++; scoreLabel.text = …; play("coin"); if (score === total) go("win", score); });`
- `player.onCollide("spike", () => { shake(8); go("lose", score); });`
- `player.onUpdate(() => { if (player.pos.y > height() + 50) go("lose", score); });` — fall-off-world.

### 10. Build `scene("win", score)` and `scene("lose", score)`
Each adds a centred `text(...)` object showing the result and a "press R to retry"
prompt, plus an `onKeyPress("r", () => go("game"))`.

### 11. Kick it off
```js
go("game");
```

---

Verification
------------
- Open `index.html` directly in a browser — game runs immediately.
- Arrow keys move; `Space` jumps once on ground, once more mid-air.
- Touching a coin removes it, increments score, plays pickup sound.
- Collecting every coin → win scene.
- Touching the spike → lose scene with screen shake.
- Falling off the bottom of the canvas → lose scene.
- `R` restarts from any scene.
- No console errors. No build step. No network requests besides the CDN script and asset URLs.
