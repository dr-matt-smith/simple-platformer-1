# Bean's coin run

A tiny vanilla-JS platformer — Canvas 2D, no engine, collect coins, dodge spikes.

## Running locally

```bash
npm install
npm run dev       # dev server at http://localhost:5173
```

## Building

```bash
npm run build     # writes /dist
npm run preview   # serves /dist locally to sanity-check the build
```

The build output in `/dist` is self-contained — open `dist/index.html` from any
static host (or directly) and the game runs with no network dependencies.

## Controls

- **&larr; &rarr;** — move
- **Space** / **&uarr;** — jump (single jump only)
- **R** — restart

## Layout

- `src/index.html` — page shell with `<canvas id="game">`
- `src/css/` — `layout.css` (page chrome), `game.css` (canvas styling)
- `src/js/main.js` — entry point: build the Game, load assets, run the loop
- `src/js/core/` — `game.js`, `scene.js`, `input.js`, `assets.js`, `aabb.js`
- `src/js/entities/` — `player.js`, `platform.js`, `coin.js`, `spike.js`
- `src/js/scenes/` — `title.js`, `game.js`, `win.js`, `lose.js`
- `src/js/level.js` — `LEVELS` manifest, `splitLevel()` + `parseLevel()` builders
- `src/public/assets/levels/` — `level1.txt`, `level2.txt` (ASCII level layouts)
- `src/public/assets/` — `bean.png`, `coin.png`, `spike.png`, `coin.mp3` (see `sources.md`)
