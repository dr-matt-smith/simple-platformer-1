import { Scene } from "../core/scene.js";
import { CANVAS_W, CANVAS_H, COLOURS } from "../constants.js";
import { LEVEL_MAP, parseLevel } from "../level.js";
import { rectsOverlap } from "../core/aabb.js";
import { logEvent, setScene as logSetScene } from "../logger.js";
import { WinScene }  from "./win.js";
import { LoseScene } from "./lose.js";

/**
 * Main gameplay. Builds the level fresh on every `enter()` (so restart
 * via R produces clean entity state), drives the player update, and
 * checks the three transition conditions every frame:
 *
 *   - all coins collected   → WinScene
 *   - touched a spike       → LoseScene
 *   - fell below the canvas → LoseScene
 *
 * R restarts the scene mid-run. The score HUD is drawn last so it sits
 * above any entity that might pass under the top-left corner.
 */
export class GameScene extends Scene {
  enter() {
    logSetScene("game");
    logEvent("scene:enter");

    const lvl = parseLevel(LEVEL_MAP);
    this.player     = lvl.player;
    this.platforms  = lvl.platforms;
    this.coins      = lvl.coins;
    this.spikes     = lvl.spikes;
    this.score      = 0;
    this.totalCoins = this.coins.length;

    logEvent("game:start", { totalCoins: this.totalCoins });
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
          logEvent("game:win", { score: this.score });
          this.game.setScene(new WinScene(this.game, this.score));
          return;
        }
      }
    }

    for (const s of this.spikes) {
      if (rectsOverlap(this.player, s)) {
        logEvent("spike:hit", { score: this.score, pos: this.player.snap() });
        logEvent("game:lose", { reason: "spike", score: this.score });
        this.game.setScene(new LoseScene(this.game, this.score));
        return;
      }
    }

    if (this.player.y > CANVAS_H + 50) {
      logEvent("fall:off-world", { score: this.score });
      logEvent("game:lose", { reason: "fall", score: this.score });
      this.game.setScene(new LoseScene(this.game, this.score));
      return;
    }

    if (this.game.input.wasPressed("r")) {
      logEvent("input:restart");
      this.game.setScene(new GameScene(this.game));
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
    ctx.fillText(`coins: ${this.score}`, 12, 30);
  }
}
