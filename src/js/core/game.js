import { CANVAS_W, CANVAS_H } from "../constants.js";

/**
 * Top-level orchestrator. Owns the canvas, its 2D context, the asset
 * loader, the input system, and the currently-active scene. Runs the
 * requestAnimationFrame loop and routes update/draw calls to the scene.
 *
 * Constructed once in `main.js` after assets have loaded.
 */
export class Game {
  /**
   * @param {object}        deps
   * @param {HTMLCanvasElement} deps.canvas - the <canvas id="game"> element
   * @param {AssetLoader}   deps.assets    - preloaded sprites + sounds
   * @param {Input}         deps.input     - shared keyboard input instance
   */
  constructor({ canvas, assets, input }) {
    this.canvas = canvas;
    this.ctx    = canvas.getContext("2d");
    this.ctx.imageSmoothingEnabled = false;
    this.assets = assets;
    this.input  = input;
    this.scene  = null;
  }

  /**
   * Swap the active scene. Calls `exit()` on the outgoing scene and
   * `enter()` on the incoming one. Safe to call from inside a scene's
   * own update — the loop reads `this.scene` afresh each frame.
   */
  setScene(sceneInstance) {
    if (this.scene) this.scene.exit();
    this.scene = sceneInstance;
    this.scene.enter();
  }

  /**
   * Begin the requestAnimationFrame loop. `dt` is clamped to 1/30s so
   * physics doesn't tunnel after a tab-blur stall.
   */
  start() {
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min((now - last) / 1000, 1 / 30);
      last = now;
      this.scene.update(dt);
      this.ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
      this.scene.draw(this.ctx);
      this.input.endFrame();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}
