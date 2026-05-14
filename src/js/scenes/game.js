import {
  SPEED,
  JUMP_FORCE,
  TILE,
  LEVEL_COLS,
} from "../constants.js";

import { LEVEL_MAP, tileRecipes, findSpawn } from "../level.js";
import { logEvent, setScene } from "../logger.js";

export function registerGameScene() {
  scene("game", () => {
    setScene("game");
    logEvent("scene:enter");

    const level = addLevel(LEVEL_MAP, {
      tileWidth: TILE,
      tileHeight: TILE,
      tiles: tileRecipes,
    });

    const spawn = findSpawn(LEVEL_MAP);
    const player = add([
      sprite("bean"),
      pos(spawn.x, spawn.y),
      area(),
      body({ jumpForce: JUMP_FORCE }),
      anchor("center"),
      "player",
    ]);

    // addLevel scopes its children under the returned level object, so
    // top-level get("coin") doesn't see them — use level.get(...) instead.
    const totalCoins = level.get("coin").length;
    logEvent("game:start", { totalCoins });

    let jumpsLeft = 1;
    player.onGround(() => { jumpsLeft = 1; });

    let score = 0;
    const scoreLabel = add([
      text("coins: 0", { size: 32, font: "monospace" }),
      pos(12, 10),
      color(236, 235, 230),
      fixed(),
      z(100),
    ]);

    onKeyDown("left",  () => player.move(-SPEED, 0));
    onKeyDown("right", () => player.move( SPEED, 0));

    onKeyPress("left",  () => logEvent("input:left"));
    onKeyPress("right", () => logEvent("input:right"));

    onKeyPress("space", () => {
      if (player.isGrounded()) {
        logEvent("input:jump", { kind: "ground", pos: snapPos(player) });
        player.jump();
      } else if (jumpsLeft > 0) {
        logEvent("input:jump", { kind: "double", pos: snapPos(player) });
        player.jump(JUMP_FORCE * 0.85);
        jumpsLeft--;
      } else {
        logEvent("input:jump", { kind: "ignored", pos: snapPos(player) });
      }
    });

    onKeyPress("r", () => {
      logEvent("input:restart");
      go("game");
    });

    player.onCollide("coin", (coin) => {
      destroy(coin);
      score++;
      scoreLabel.text = `coins: ${score}`;
      play("coin", { volume: 0.4 });
      logEvent("coin:pickup", { score, totalCoins, pos: snapPos(player) });
      if (score === totalCoins) {
        logEvent("game:win", { score });
        go("win", score);
      }
    });

    player.onCollide("spike", () => {
      shake(8);
      logEvent("spike:hit", { score, pos: snapPos(player) });
      logEvent("game:lose", { reason: "spike", score });
      go("lose", score);
    });

    const worldWidth = LEVEL_COLS * TILE;
    player.onUpdate(() => {
      if (player.pos.y > height() + 50) {
        logEvent("fall:off-world", { score });
        logEvent("game:lose", { reason: "fall", score });
        go("lose", score);
      }
      const halfW = width() / 2;
      const camX = Math.max(halfW, Math.min(player.pos.x, worldWidth - halfW));
      camPos(camX, height() / 2);
    });
  });
}

function snapPos(obj) {
  return { x: Math.round(obj.pos.x), y: Math.round(obj.pos.y) };
}
