import { logEvent, setScene } from "../logger.js";

export function registerWinScene() {
  scene("win", (score) => {
    setScene("win");
    logEvent("scene:enter", { score });

    add([
      text(`you got all ${score} coins!\n\npress R to play again`, {
        size: 48, align: "center",
      }),
      pos(center()),
      anchor("center"),
      color(255, 184, 77),
    ]);
    onKeyPress("r", () => {
      logEvent("input:restart");
      go("game");
    });
  });
}
