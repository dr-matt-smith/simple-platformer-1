import { Scene } from "../core/scene.js";
import { CANVAS_W, CANVAS_H, COLOURS } from "../constants.js";
import { logEvent, setScene as logSetScene } from "../logger.js";
import { GameScene } from "./game.js";

const HOLD = 1.0; // seconds the splash stays up before auto-advancing

/**
 * Brief "Level N" splash shown when entering or advancing into a level
 * (not on a death-retry — LoseScene goes straight back to GameScene).
 * Auto-advances after HOLD seconds; SPACE skips immediately so players
 * who have seen it on repeated runs aren't held up.
 */
export class LevelIntroScene extends Scene {
  constructor(game, levelIndex) {
    super(game);
    this.levelIndex = levelIndex;
    this.elapsed = 0;
  }

  enter() {
    logSetScene("levelIntro");
    logEvent("scene:enter", { level: this.levelIndex + 1 });
  }

  update(dt) {
    this.elapsed += dt;
    if (this.elapsed >= HOLD || this.game.input.wasPressed("space")) {
      this.game.setScene(new GameScene(this.game, this.levelIndex));
    }
  }

  draw(ctx) {
    ctx.fillStyle = COLOURS.bg;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    ctx.fillStyle = COLOURS.accent;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.font = "bold 48px monospace";
    ctx.fillText(`Level ${this.levelIndex + 1}`, CANVAS_W / 2, CANVAS_H / 2);
  }
}
