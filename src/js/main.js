import    kaplay from "kaplay";
import "../css/layout.css";
import "../css/game.css";
import { GRAVITY } from "./constants.js";
import { registerGameScene } from "./scenes/game.js";
import { registerWinScene } from "./scenes/win.js";
import { registerLoseScene } from "./scenes/lose.js";

const k = kaplay({
  width: 640,
  height: 400,
  background: [24, 26, 32],
  root: document.getElementById("game"),
  letterbox: true,
  crisp: true,
});

Object.assign(globalThis, k);

loadSprite("bean", "/assets/bean.png");
loadSound("coin",  "/assets/coin.mp3");

setGravity(GRAVITY);

registerGameScene();
registerWinScene();
registerLoseScene();

go("game");
