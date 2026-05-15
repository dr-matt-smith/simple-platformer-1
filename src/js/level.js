import { TILE, LEVEL_COLS, LEVEL_ROWS } from "./constants.js";
import { Player }   from "./entities/player.js";
import { Platform } from "./entities/platform.js";
import { Coin }     from "./entities/coin.js";
import { Spike }    from "./entities/spike.js";

// Level layouts live in src/public/assets/levels/<name>.txt and are
// preloaded by main.js. LEVELS is the load + progression order:
// clearing LEVELS[i] advances to LEVELS[i+1]; clearing the last one wins.
export const LEVELS = ["level1", "level2"];

// Legend (same as the v4 hardcoded map):
//   '#' ground (solid)   '=' static platform   '$' coin
//   '^' spike   '@' player spawn   '.' empty

// Turn raw level-file text into the row array parseLevel expects.
//  - splits on LF or CRLF
//  - drops a single trailing empty line (editors append one)
//  - pads short rows to LEVEL_COLS with '.' (forgiving hand-editing;
//    warns so the author knows the file was ragged)
//  - throws on an over-long row or a wrong row count (fail loudly —
//    see v5 design decisions; width padding does not soften this)
export function splitLevel(text, name = "level") {
  const rows = text.split(/\r?\n/);
  if (rows.length && rows[rows.length - 1] === "") rows.pop();
  if (rows.length !== LEVEL_ROWS) {
    throw new Error(`${name}: ${rows.length} rows (expected ${LEVEL_ROWS})`);
  }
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

export function parseLevel(rows) {
  const out = { player: null, platforms: [], coins: [], spikes: [] };
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      const x = c * TILE, y = r * TILE;
      switch (ch) {
        case "@": out.player = new Player(x, y); break;
        case "#": out.platforms.push(new Platform(x, y, TILE, TILE, "ground")); break;
        case "=": out.platforms.push(new Platform(x, y, TILE, 14, "platform")); break;
        case "$": out.coins.push(new Coin(x, y)); break;
        case "^": out.spikes.push(new Spike(x, y)); break;
        case ".":
        case " ": break;
        default:
          throw new Error(`unknown level char '${ch}' at row ${r}, col ${c}`);
      }
    }
  }
  if (!out.player) throw new Error("level has no @ spawn");
  return out;
}
