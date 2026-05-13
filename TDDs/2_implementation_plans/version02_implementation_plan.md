version 2 — implementation plan
===============================

Goal
----
Convert the single-file `index.html` platformer into a Node project with a `/src`
source tree and a buildable `/dist` output (single bundled JS file).
Tooling: **Vite** (dev server + bundler — zero-config, handles HTML entry,
ES modules, CSS, and asset copying out of the box).

---

Target structure
----------------

```
kaplay1_simple_platformer/
├── package.json
├── vite.config.js
├── src/
│   ├── index.html               # HTML entry — references main.js + css
│   ├── public/
│   │   ├── README.md            # static asset — copied verbatim to dist/
│   │   └── assets/
│   │       ├── bean.png         # kaplay mascot sprite (was CDN)
│   │       ├── coin.mp3         # coin pickup sound (was CDN)
│   │       └── sources.md       # attribution — origin URL + licence for each asset
│   ├── css/
│   │   ├── layout.css           # body, header, footer, controls
│   │   └── game.css             # #game canvas styling
│   └── js/
│       ├── main.js              # entry point — kaplay() init + go("game")
│       ├── constants.js         # SPEED, JUMP_FORCE, GRAVITY
│       └── scenes/
│           ├── game.js          # scene("game", …)
│           ├── win.js           # scene("win", …)
│           └── lose.js          # scene("lose", …)
└── dist/                        # build output (gitignored)
    ├── index.html               # rewritten by Vite with hashed asset refs
    ├── assets/
    │   ├── index-[hash].js      # single bundled JS file
    │   └── index-[hash].css     # single bundled CSS file
    └── README.md                # copied from /src/public
```

---

Steps
-----

### 1. Initialize Node project
- `npm init -y`
- Install deps:
  - `vite` (dev server + bundler)
  - `kaplay@3001` (so it can be `import`-ed instead of loaded from CDN — lets Vite bundle it)
- Add `package.json` scripts:
  - `"dev": "vite"`
  - `"build": "vite build"`
  - `"preview": "vite preview"` *(optional — serve built `/dist` locally to verify)*
- Set `"type": "module"` so `vite.config.js` can use ES module syntax.

### 2. Create `vite.config.js`
Minimal config to point Vite at `/src`:
```js
import { defineConfig } from "vite";

export default defineConfig({
  root: "src",                  // index.html lives in /src
  publicDir: "public",          // /src/public — copied verbatim to dist/
  build: {
    outDir: "../dist",          // dist at project root, not src/dist
    emptyOutDir: true,
  },
});
```
That's it. No custom `server.js`, no custom `build.js`.

### 3. Extract CSS from `index.html` into `/src/css/`
Split the existing `<style>` block:
- **`layout.css`** — `:root` vars, `html/body`, `header`, `h1`, `p.sub`, `.controls`, `footer`.
- **`game.css`** — `#game` styles.

These can be imported from `main.js` (`import "../css/layout.css"`) — Vite will
bundle them into a single CSS file in `/dist` automatically. Alternative: keep
them as `<link>` tags in `index.html`; Vite still picks them up.
**Recommendation:** import from JS — keeps the HTML clean.

### 4. Extract JS from `index.html` into `/src/js/`
Split the existing `<script>` block by responsibility:
- **`constants.js`** — exports `SPEED`, `JUMP_FORCE`, `GRAVITY`.
- **`scenes/game.js`** — exports a function that registers `scene("game", …)`. Imports constants.
- **`scenes/win.js`** — exports a function that registers `scene("win", …)`.
- **`scenes/lose.js`** — exports a function that registers `scene("lose", …)`.
- **`main.js`** — entry point:
  - `import kaplay from "kaplay"` and call `kaplay({…})`
  - `import "../css/layout.css"` and `"../css/game.css"`
  - calls `loadSprite`, `loadSound`, `setGravity`
  - imports and invokes each scene registrar
  - calls `go("game")`

**Kaplay globals:** kaplay's API is global-style (`add`, `scene`, `go`, etc.).
Two options:
- `const k = kaplay({…}); Object.assign(globalThis, k);` once in `main.js`, then
  use globals everywhere. Simplest, matches v1 code.
- Destructure into named imports per file. More explicit, more boilerplate.

**Recommendation:** option 1 — minimal change from v1.

### 5. Rewrite `/src/index.html`
Strip out the inline `<style>` and `<script>` blocks. Keep the body markup
(`<header>`, `#game`, `.controls`, `<footer>`) identical. Add one line in
`<head>`:
```html
<script type="module" src="/js/main.js"></script>
```
Vite handles the rest — in dev it serves the modules directly with HMR; in
build it bundles everything and rewrites the `<script>` tag to point at the
hashed bundle.

### 6. Download remote assets into `src/public/assets/`
Currently `main.js` loads:
- `https://play.kaplayjs.com/bean.png`
- `https://play.kaplayjs.com/sounds/score.mp3`

Download both files into `src/public/assets/` (as `bean.png` and `coin.mp3`)
and update `main.js`:
```js
loadSprite("bean", "/assets/bean.png");
loadSound("coin",  "/assets/coin.mp3");
```
Files under `src/public/` are served at their root path in dev (e.g.
`/assets/bean.png`) and copied verbatim to `dist/assets/` on build — the
same URL works in both modes. Result: game runs fully offline once loaded.

Also create `src/public/assets/sources.md` — a short attribution record so
anyone reusing these assets can check the origin and licence before copying
them into another project. Example layout:
```
# Asset sources

- bean.png
    - source: https://play.kaplayjs.com/bean.png
    - licence: (check kaplay repo)
- coin.mp3
    - source: https://play.kaplayjs.com/sounds/score.mp3
    - licence: (check kaplay repo)
```
Fill in the actual licence by checking the [kaplay GitHub repo](https://github.com/kaplayjs/kaplay) `LICENSE` and `/assets` folder during implementation. This file gets copied to `dist/assets/sources.md` automatically (it's in `public/`), so attribution travels with the built output.

### 7. Add `src/public/README.md`
Short project description, with run instructions:
- `npm install`
- `npm run dev` → opens at http://localhost:5173 (Vite default)
- `npm run build` → produces self-contained `/dist`
- `npm run preview` → serves the built `/dist` locally

Anything in `src/public/` is copied verbatim to `dist/` by Vite — no extra script needed.

### 8. Update `.gitignore`
Add:
```
node_modules/
dist/
```

---

Verification
------------
- `npm run dev` serves the game at http://localhost:5173 and it plays identically to v1.
- `npm run build` produces `/dist` containing `index.html`, `assets/index-[hash].js`, `assets/index-[hash].css`, `assets/bean.png`, `assets/coin.mp3`, and `README.md`.
- `npm run preview` serves the built `/dist` and the game plays end-to-end.
- **Offline test:** disable network in DevTools and reload — game still loads and plays (no requests to `play.kaplayjs.com`).

---

Open questions / things to decide while implementing
----------------------------------------------------
- **Single-file output:** Vite's default produces one JS chunk + one CSS file
  for an app this small (no dynamic imports). If a literally-single-file output
  is needed (everything inlined into `index.html`), add `vite-plugin-singlefile`.
  *(Recommendation: default Vite output is fine — meets "single bundled JS file".)*
- **README location:** `src/public/README.md` makes it copy to `dist/`, but it
  also gets served at `/README.md` in dev. If we want it next to the source code
  (e.g. `/src/README.md`) and *also* in `/dist`, use `vite-plugin-static-copy`
  with an explicit copy rule. *(Recommendation: `public/` route — simplest.)*
