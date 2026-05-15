import { Scene } from "../core/scene.js";
import { CANVAS_W, CANVAS_H, COLOURS } from "../constants.js";
import { LEVELS, splitLevel, parseLevel } from "../level.js";
import { rectsOverlap } from "../core/aabb.js";
import { logEvent, setScene as logSetScene } from "../logger.js";
import { WinScene }  from "./win.js";
import { LoseScene } from "./lose.js";
import { LevelIntroScene } from "./levelIntro.js";

/**
 * Main gameplay for a single level. The level to play is given as an
 * index into the LEVELS manifest; the layout text was preloaded by
 * main.js and is parsed fresh on every `enter()` (so R / retry produce
 * clean entity state). Each frame checks the transition conditions:
 *
 *   - all coins collected, more levels remain → next LevelIntroScene
 *   - all coins collected, last level         → WinScene
 *   - touched a spike / fell below the canvas  → LoseScene (same level)
 *
 * R restarts the current level (no intro). The score/level HUD is drawn
 * last so it sits above any entity passing under the top-left corner.
 */
export class GameScene extends Scene {
  constructor(game, levelIndex = 0) {
    super(game);
    this.levelIndex = levelIndex;
  }

  enter() {
    logSetScene("game");
    logEvent("scene:enter", { level: this.levelIndex + 1 });

    const name = LEVELS[this.levelIndex];
    const rows = splitLevel(this.game.assets.level(name), name);
    const lvl  = parseLevel(rows);
    this.player     = lvl.player;
    this.platforms  = lvl.platforms;
    this.coins      = lvl.coins;
    this.spikes     = lvl.spikes;
    this.score      = 0;
    this.totalCoins = this.coins.length;

    logEvent("game:start", { level: this.levelIndex + 1, totalCoins: this.totalCoins });
  }

  update(dt) {
    this.player.update(dt, this);

    for (const c of this.coins) {
      if (!c.collected && rectsOverlap(this.player, c)) {
        c.collected = true;
        this.score++;
        this.game.assets.play("coin", { volume: 0.4 });
        logEvent("coin:pickup", { score: this.score, totalCoins: this.totalCoins });
        if (this.score === this.totalCoins) {
          const next = this.levelIndex + 1;
          if (next < LEVELS.length) {
            logEvent("level:clear", { level: this.levelIndex + 1 });
            this.game.setScene(new LevelIntroScene(this.game, next));
          } else {
            logEvent("game:win", { score: this.score });
            this.game.setScene(new WinScene(this.game, this.score));
          }
          return;
        }
      }
    }

    for (const s of this.spikes) {
      if (rectsOverlap(this.player, s)) {
        logEvent("spike:hit", { score: this.score, pos: this.player.snap() });
        logEvent("game:lose", { reason: "spike", score: this.score });
        this.game.setScene(new LoseScene(this.game, this.score, this.levelIndex));
        return;
      }
    }

    if (this.player.y > CANVAS_H + 50) {
      logEvent("fall:off-world", { score: this.score });
      logEvent("game:lose", { reason: "fall", score: this.score });
      this.game.setScene(new LoseScene(this.game, this.score, this.levelIndex));
      return;
    }

    if (this.game.input.wasPressed("r")) {
      logEvent("input:restart");
      this.game.setScene(new GameScene(this.game, this.levelIndex));
    }
  }

  draw(ctx) {
    ctx.fillStyle = COLOURS.bg;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    for (const p of this.platforms) p.draw(ctx);
    for (const c of this.coins) if (!c.collected) c.draw(ctx, this.game.assets);
    for (const s of this.spikes) s.draw(ctx, this.game.assets);
    this.player.draw(ctx, this.game.assets);

    ctx.fillStyle = COLOURS.text;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.font = "bold 24px monospace";
    ctx.fillText(`coins: ${this.score}   level: ${this.levelIndex + 1}`, 12, 30);
  }
}
