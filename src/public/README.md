# Bean's coin run

A tiny Kaplay platformer — collect coins, dodge spikes, double-jump.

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
- **Space** — jump (double-jump in mid-air)
- **R** — restart

## Layout

- `src/index.html` — page shell
- `src/css/` — `layout.css` (page chrome), `game.css` (canvas styling)
- `src/js/main.js` — entry point: kaplay init, asset loading, scene registration
- `src/js/scenes/` — `game.js`, `win.js`, `lose.js`
- `src/public/assets/` — `bean.png`, `coin.mp3` (see `sources.md` for attribution)
