import {
  TILE,
  MOVE_SPEED,
  PATROL_RANGE_X,
  LIFT_RANGE_Y,
  JUMP_FORCE,
} from "./constants.js";

// 64 columns x 20 rows. Each character maps to a recipe in `tileRecipes` below.
// Legend:
//   '#' ground tile (solid)
//   '=' static platform tile
//   '<' horizontal-patrol moving platform tile
//   '|' vertical-lift moving platform tile
//   '$' coin
//   '^' spike
//   '@' player spawn
//   '.' empty space
export const LEVEL_MAP = [
  "................................................................", // 0
  "................................................................", // 1
  "...........$..............$.....................$...............", // 2
  "..........====...........====.................====..............", // 3
  "................................................................", // 4
  "................................................................", // 5
  "......$.....................$..............$....................", // 6
  ".....===...................===............===...................", // 7
  "................................................................", // 8
  "...............................<<<<.............|||...........$.", // 9
  "............................................................====", // 10
  "................................................................", // 11
  "@...............................................................", // 12
  "====............................................................", // 13
  "................................................................", // 14
  "................................................................", // 15
  "................................................................", // 16
  "..................^^^.........................^^^...............", // 17
  "................................................................", // 18
  "################################################################", // 19
];

// Lighter colour + thicker outline marks moving platforms so the player can
// plan jumps (per v3 design recommendation). Stored as plain RGB tuples so
// they can be defined at module-load time, before kaplay's globals exist;
// the recipes below call rgb()/color() at scene-build time when globals are ready.
const STATIC_PLATFORM_RGB  = [82, 90, 108];
const MOVING_PLATFORM_RGB  = [140, 150, 175];
const PLATFORM_OUTLINE_RGB = [34, 38, 48];
const GROUND_RGB           = [54, 60, 72];

export const tileRecipes = {
  "#": () => [
    rect(TILE, TILE),
    area(),
    body({ isStatic: true }),
    color(...GROUND_RGB),
    "ground",
  ],

  "=": () => [
    rect(TILE, 14),
    area(),
    body({ isStatic: true }),
    color(...STATIC_PLATFORM_RGB),
    outline(2, rgb(...PLATFORM_OUTLINE_RGB)),
  ],

  "<": () => [
    rect(TILE, 14),
    area(),
    body({ isStatic: true }),
    color(...MOVING_PLATFORM_RGB),
    outline(3, rgb(...PLATFORM_OUTLINE_RGB)),
    {
      dir: 1,
      minX: null,
      maxX: null,
      update() {
        if (this.minX === null) {
          this.minX = this.pos.x - PATROL_RANGE_X;
          this.maxX = this.pos.x + PATROL_RANGE_X;
        }
        this.pos.x += this.dir * MOVE_SPEED * dt();
        if (this.pos.x >= this.maxX) { this.pos.x = this.maxX; this.dir = -1; }
        if (this.pos.x <= this.minX) { this.pos.x = this.minX; this.dir =  1; }
      },
    },
  ],

  "|": () => [
    rect(TILE, 14),
    area(),
    body({ isStatic: true }),
    color(...MOVING_PLATFORM_RGB),
    outline(3, rgb(...PLATFORM_OUTLINE_RGB)),
    {
      dir: 1,
      minY: null,
      maxY: null,
      update() {
        if (this.minY === null) {
          this.minY = this.pos.y - LIFT_RANGE_Y;
          this.maxY = this.pos.y + LIFT_RANGE_Y;
        }
        this.pos.y += this.dir * MOVE_SPEED * 0.6 * dt();
        if (this.pos.y >= this.maxY) { this.pos.y = this.maxY; this.dir = -1; }
        if (this.pos.y <= this.minY) { this.pos.y = this.minY; this.dir =  1; }
      },
    },
  ],

  "$": () => [
    sprite("coin"),
    area(),
    anchor("center"),
    "coin",
  ],

  "^": () => [
    sprite("spike"),
    area(),
    anchor("bot"),
    "spike",
  ],
};

// The `@` character marks the player spawn point. We don't include it in
// tileRecipes because the player is a dynamic body — game.js adds it via
// `add([...])` so it can store the reference for input/collision handlers.
export function findSpawn(rows) {
  for (let y = 0; y < rows.length; y++) {
    const x = rows[y].indexOf("@");
    if (x !== -1) return { x: x * TILE + TILE / 2, y: y * TILE + TILE / 2 };
  }
  return { x: TILE * 2, y: TILE * 2 };
}
