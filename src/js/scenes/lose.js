import { Scene } from "../core/scene.js";
import { CANVAS_W, CANVAS_H, COLOURS } from "../constants.js";
import { logEvent, setScene as logSetScene } from "../logger.js";
import { GameScene } from "./game.js";

/**
 * Shown when the player dies (spike or fall). Displays the score and
 * routes SPACE straight into a new GameScene — failure should retry
 * fast, not detour back through the title screen.
 */
export class LoseScene extends Scene {
  constructor(game, score) {
    super(game);
    this.score = score;
  }

  enter() {
    logSetScene("lose");
    logEvent("scene:enter", { score: this.score });
  }

  update() {
    if (this.game.input.wasPressed("space")) {
      this.game.setScene(new GameScene(this.game));
    }
  }

  draw(ctx) {
    ctx.fillStyle = COLOURS.bg;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    ctx.fillStyle = COLOURS.text;
    ctx.textAlign = "center";
    ctx.font = "bold 56px monospace";
    ctx.fillText("GAME OVER", CANVAS_W / 2, 150);

    ctx.font = "24px monospace";
    ctx.fillText(`coins: ${this.score}`, CANVAS_W / 2, 220);

    ctx.fillStyle = COLOURS.accent;
    ctx.font = "bold 22px monospace";
    ctx.fillText("Press SPACE to retry", CANVAS_W / 2, 310);
  }
}
