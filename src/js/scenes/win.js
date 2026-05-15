import { Scene } from "../core/scene.js";
import { CANVAS_W, CANVAS_H, COLOURS } from "../constants.js";
import { logEvent, setScene as logSetScene } from "../logger.js";
import { TitleScene } from "./title.js";

/**
 * Shown when every coin has been collected. Displays the final score
 * and routes SPACE back to the title screen (not straight into a new
 * game) — the win is a moment to pause and celebrate, not retry-fast.
 */
export class WinScene extends Scene {
  constructor(game, score) {
    super(game);
    this.score = score;
  }

  enter() {
    logSetScene("win");
    logEvent("scene:enter", { score: this.score });
  }

  update() {
    if (this.game.input.wasPressed("space")) {
      this.game.setScene(new TitleScene(this.game));
    }
  }

  draw(ctx) {
    ctx.fillStyle = COLOURS.bg;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    ctx.fillStyle = COLOURS.accent;
    ctx.textAlign = "center";
    ctx.font = "bold 56px monospace";
    ctx.fillText("YOU WIN", CANVAS_W / 2, 150);

    ctx.fillStyle = COLOURS.text;
    ctx.font = "24px monospace";
    ctx.fillText(`coins: ${this.score}`, CANVAS_W / 2, 220);

    ctx.font = "bold 22px monospace";
    ctx.fillText("Press SPACE for title", CANVAS_W / 2, 310);
  }
}
