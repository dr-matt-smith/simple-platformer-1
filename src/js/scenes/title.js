import { Scene } from "../core/scene.js";
import { CANVAS_W, CANVAS_H, COLOURS } from "../constants.js";
import { logEvent, setScene as logSetScene } from "../logger.js";
import { LevelIntroScene } from "./levelIntro.js";

/**
 * Opening screen. Shows the game name, controls legend, and a "Press
 * SPACE to start" prompt. SPACE transitions to the level-1 intro.
 *
 * This SPACE press is also the user gesture that unlocks audio
 * playback in modern browsers, so by the time GameScene runs the coin
 * pickup sound can play without being blocked by autoplay policy.
 */
export class TitleScene extends Scene {
  enter() {
    logSetScene("title");
    logEvent("scene:enter");
  }

  update() {
    if (this.game.input.wasPressed("space")) {
      this.game.setScene(new LevelIntroScene(this.game, 0));
    }
  }

  draw(ctx) {
    ctx.fillStyle = COLOURS.bg;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    ctx.fillStyle = COLOURS.accent;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.font = "bold 44px monospace";
    ctx.fillText("Simple Platformer 1", CANVAS_W / 2, 110);

    ctx.fillStyle = COLOURS.text;
    ctx.font = "20px monospace";
    ctx.fillText("Arrows: move",                       CANVAS_W / 2, 190);
    ctx.fillText("Space / Up: jump",                   CANVAS_W / 2, 220);
    ctx.fillText("R: restart",                         CANVAS_W / 2, 250);
    ctx.fillText("Collect all coins. Avoid spikes.",   CANVAS_W / 2, 290);

    ctx.fillStyle = COLOURS.accent;
    ctx.font = "bold 24px monospace";
    ctx.fillText("Press SPACE to start", CANVAS_W / 2, 350);
  }
}
