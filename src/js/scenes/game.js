import { SPEED, JUMP_FORCE } from "../constants.js";

export function registerGameScene() {
  scene("game", () => {
    const player = add([
      sprite("bean"),
      pos(80, 200),
      area(),
      body({ jumpForce: JUMP_FORCE }),
      anchor("center"),
      "player",
    ]);

    let jumpsLeft = 1;
    player.onGround(() => { jumpsLeft = 1; });

    add([
      rect(width(), 40),
      pos(0, height() - 40),
      area(),
      body({ isStatic: true }),
      color(54, 60, 72),
      "ground",
    ]);

    const platforms = [
      [160, 300, 120],
      [340, 240, 100],
      [500, 180, 100],
    ];
    for (const [x, y, w] of platforms) {
      add([
        rect(w, 14),
        pos(x, y),
        area(),
        body({ isStatic: true }),
        color(82, 90, 108),
        outline(2, rgb(34, 38, 48)),
      ]);
    }

    const coinSpots = [
      [200, 270], [380, 210], [540, 150], [600, height() - 70],
    ];
    for (const [x, y] of coinSpots) {
      add([
        circle(8),
        pos(x, y),
        area(),
        anchor("center"),
        color(255, 184, 77),
        outline(2, rgb(120, 80, 0)),
        "coin",
      ]);
    }

    add([
      rect(20, 20),
      pos(280, height() - 60),
      area(),
      anchor("bot"),
      color(220, 80, 100),
      rotate(45),
      "spike",
    ]);

    let score = 0;
    const scoreLabel = add([
      text("coins: 0", { size: 18, font: "monospace" }),
      pos(12, 10),
      color(236, 235, 230),
      fixed(),
      z(100),
    ]);

    onKeyDown("left",  () => player.move(-SPEED, 0));
    onKeyDown("right", () => player.move( SPEED, 0));

    onKeyPress("space", () => {
      if (player.isGrounded()) {
        player.jump();
      } else if (jumpsLeft > 0) {
        player.jump(JUMP_FORCE * 0.85);
        jumpsLeft--;
      }
    });

    onKeyPress("r", () => go("game"));

    player.onCollide("coin", (coin) => {
      destroy(coin);
      score++;
      scoreLabel.text = `coins: ${score}`;
      play("coin", { volume: 0.4 });
      if (score === coinSpots.length) {
        go("win", score);
      }
    });

    player.onCollide("spike", () => {
      shake(8);
      go("lose", score);
    });

    player.onUpdate(() => {
      if (player.pos.y > height() + 50) {
        go("lose", score);
      }
    });
  });
}
