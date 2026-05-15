import { Scene } from "../core/scene.js";
import { CANVAS_W, CANVAS_H, COLOURS } from "../constants.js";
import { logEvent, setScene as logSetScene } from "../logger.js";
import { GameScene } from "./game.js";

/**
 * Shown when the player dies (spike or fall). Displays the score and
 * routes SPACE straight back into the level they died on — failure
 * should retry fast, with no title detour and no "Level N" splash.
 */
export class LoseScene extends Scene {
  constructor(game, score, levelIndex) {
    super(game);
    this.score = score;
    this.levelIndex = levelIndex;
  }

  enter() {
    logSetScene("lose");
    logEvent("scene:enter", { score: this.score });
  }

  update() {
    if (this.game.input.wasPressed("space")) {
      this.game.setScene(new GameScene(this.game, this.levelIndex));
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
