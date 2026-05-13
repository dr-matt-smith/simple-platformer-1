version 1 — design
==================

Goal
----
A tiny but complete 2D platformer that demonstrates the feel of the **Kaplay**
game library — playable in any modern browser with **no build step**.

Scope
-----
Single self-contained HTML file. Save it, double-click it, play it. No npm,
no bundler, no terminal required.

Gameplay requirements
---------------------
- **Player:** the kaplay "bean" mascot.
  - Left / right movement via arrow keys.
  - Jump on `Space`.
  - **Double jump** — one extra jump while airborne, reset on landing.
- **World:**
  - Ground strip across the bottom of the canvas.
  - A few floating platforms at varying heights.
  - Gravity pulls the player down.
- **Collectibles:** coins scattered on the platforms and ground.
  - Touching a coin removes it, plays a pickup sound, and increments the score.
- **Hazards:** at least one spike.
  - Touching a spike ends the game (lose scene).
  - Falling off the bottom of the world also ends the game.
- **Win condition:** collect every coin → win scene.
- **Restart:** `R` restarts the current scene at any time.

UI / framing
------------
- Tasteful, understated page chrome so the Kaplay canvas is the focal point.
- Dark background, monospace typography, subtle accent colour.
- Minimal page elements: title, canvas, controls legend, footer.

Technical constraints
---------------------
- **Single file:** all HTML, CSS, and JS live in one `index.html`.
- **Kaplay loaded from CDN** via `<script src="https://unpkg.com/kaplay@3001/dist/kaplay.js">` — no install step.
- **Assets loaded from kaplay's CDN** (`play.kaplayjs.com/bean.png`,
  `play.kaplayjs.com/sounds/score.mp3`) so there's nothing to download manually.
- Canvas size: 640 × 400.

Architecture
------------
The game is built in **Kaplay's component-composition style** — not a class
hierarchy. Each game object is `add([...])` with a list of components:
- `sprite()` / `rect()` / `circle()` — visual.
- `pos()` — position.
- `area()` — collider.
- `body()` — gravity + ground detection + jump.
- `anchor()`, `color()`, `outline()`, `rotate()`, `fixed()`, `z()` — visual / layout.
- String tags like `"player"`, `"coin"`, `"spike"` — used for tag-based collision handlers.

**Collisions** are tag-based: `player.onCollide("coin", coin => …)` — no
manager, no listener registration.

**Scenes** (`scene("game", …)`, `scene("win", …)`, `scene("lose", …)`) are
named functions. `go("game")` reruns a scene from scratch — that's also how
the `R`-to-restart mechanic works.

Non-goals (out of scope)
------------------------
- No build tooling (npm, bundlers, transpilation).
- No sprite art beyond the bundled "bean" mascot.
- No level editor or ASCII level loader (mentioned as a future direction).
- No moving platforms, multiple enemy types, or progression beyond one screen.
- No persistence (high scores, saves).

Future directions
-----------------
Documented so the next version can pick from this list:
- Add a second enemy type (any object tagged `"spike"` already hurts the player).
- Moving platforms via `onUpdate` position mutation — body-carrying is automatic.
- Replace coloured shapes with actual sprites (`loadSprite` + `sprite()`).
- Use `addLevel([...], { ... })` ASCII map syntax for level layout.
