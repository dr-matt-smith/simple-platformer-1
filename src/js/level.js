import { TILE } from "./constants.js";
import { Player }   from "./entities/player.js";
import { Platform } from "./entities/platform.js";
import { Coin }     from "./entities/coin.js";
import { Spike }    from "./entities/spike.js";

// 32 cols x 20 rows. Each character is a TILE-sized cell.
// Legend:
//   '#' ground (solid)
//   '=' static platform (thinner than ground)
//   '$' coin
//   '^' spike
//   '@' player spawn
//   '.' empty
export const LEVEL_MAP = [
  "................................", //  0
  "................................", //  1
  ".........$.........$............", //  2
  ".......====.......====..........", //  3
  "................................", //  4
  "..$..........$..............$...", //  5
  ".===........====...........====.", //  6
  "................................", //  7
  "................................", //  8
  ".................$..............", //  9
  "...............=====............", // 10
  "................................", // 11
  ".......$.................$......", // 12
  "......====..............====....", // 13
  "................................", // 14
  "...............====.............", // 15
  "................................", // 16
  ".........^^^..........^^^.......", // 17
  "@...............................", // 18
  "################################", // 19
];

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
