import { SPEED, JUMP_FORCE, GRAVITY, TILE } from "../constants.js";
import { resolveAxis } from "../core/aabb.js";
import { logEvent } from "../logger.js";

/**
 * The controllable bean. An AABB with velocity, gravity, and a single
 * jump. Movement is resolved one axis at a time per frame:
 *
 *   1. apply gravity to vy
 *   2. move on x, resolve any horizontal overlaps with platforms
 *   3. move on y, resolve any vertical overlaps; landing from above
 *      sets `onGround` true and zeroes vy
 *
 * Resolving each axis separately is what lets the player slide along a
 * floor without snagging on tile seams, and lets a wall stop horizontal
 * motion without affecting falling.
 *
 * The player consults `scene.game.input` for keys and iterates over
 * `scene.platforms` for collisions, so it must be `update()`-ed with
 * the owning scene as the second arg.
 */
export class Player {
  constructor(x, y) {
    this.x = x; this.y = y;
    this.w = TILE; this.h = TILE;
    this.vx = 0; this.vy = 0;
    this.onGround = false;
  }

  update(dt, scene) {
    const input = scene.game.input;

    this.vx = 0;
    if (input.isDown("left"))  this.vx = -SPEED;
    if (input.isDown("right")) this.vx =  SPEED;

    if (input.wasPressed("left"))  logEvent("input:left");
    if (input.wasPressed("right")) logEvent("input:right");

    const wantsJump = input.wasPressed("space") || input.wasPressed("up");
    if (wantsJump && this.onGround) {
      this.vy = -JUMP_FORCE;
      this.onGround = false;
      logEvent("input:jump", { pos: this.snap() });
    } else if (wantsJump) {
      logEvent("input:jump:ignored", { pos: this.snap() });
    }

    this.vy += GRAVITY * dt;

    this.x += this.vx * dt;
    for (const p of scene.platforms) {
      const corrected = resolveAxis(this, p, "x");
      if (corrected !== null) this.x = corrected;
    }

    this.y += this.vy * dt;
    this.onGround = false;
    for (const p of scene.platforms) {
      const corrected = resolveAxis(this, p, "y");
      if (corrected !== null) {
        const landedFromAbove = this.vy > 0;
        this.y = corrected;
        if (landedFromAbove) this.onGround = true;
        this.vy = 0;
      }
    }
  }

  draw(ctx, assets) {
    ctx.drawImage(assets.sprite("bean"), this.x, this.y, this.w, this.h);
  }

  snap() {
    return { x: Math.round(this.x), y: Math.round(this.y) };
  }
}
