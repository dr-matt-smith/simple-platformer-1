export function registerLoseScene() {
  scene("lose", (score) => {
    add([
      text(`game over\ncoins: ${score}\n\npress R to retry`, {
        size: 48, align: "center",
      }),
      pos(center()),
      anchor("center"),
      color(236, 235, 230),
    ]);
    onKeyPress("r", () => go("game"));
  });
}
