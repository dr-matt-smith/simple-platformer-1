# Simple Platformer 1

A tiny 2D platformer — **vanilla JavaScript, Canvas 2D, no game engine**. Play as
Bean: collect every coin, dodge the spikes, and clear both levels.

## Gameplay

- Move with the **arrow keys** (or `A` / `D`), jump with **Space** / **Up**.
- Grab all coins to advance; touching a spike sends you back.
- Two hand-built levels loaded from plain-text ASCII maps.

## Running locally

```bash
npm install
npm run dev       # dev server at http://localhost:5173
```

## Building

```bash
npm run build     # writes a self-contained bundle to /dist
npm run preview   # serve /dist locally to sanity-check the build
```

The `/dist` output has no network dependencies — open `dist/index.html` from any
static host and the game runs fully offline.

## Tests

```bash
npm test          # Playwright end-to-end tests
```

## Project layout

| Path | Purpose |
|------|---------|
| `src/js/core/` | Engine primitives — game loop, scenes, input, AABB collision, assets |
| `src/js/entities/` | Player, coin, spike, platform |
| `src/js/scenes/` | Title, level intro, game, win, lose |
| `src/public/assets/levels/` | `level1.txt` / `level2.txt` ASCII tile maps |
| `tests/` | Playwright specs |
| `TDDs/` | Design docs, implementation plans, and transcripts |

### Level map legend

Levels are 32×20 grids of characters:

| Char | Meaning |
|------|---------|
| `@` | Player start |
| `$` | Coin |
| `=` | Platform |
| `#` | Ground |
| `^` | Spike |
| `.` | Empty space |

## Assets & licence

Sprites and sound are sourced from the [kaplay](https://github.com/kaplayjs/kaplay)
project's demo site — see `src/public/assets/sources.md` for full attribution and
licence notes before reusing them elsewhere.