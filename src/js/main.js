import "../css/layout.css";
import "../css/game.css";
import { CANVAS_W, CANVAS_H } from "./constants.js";
import { Game }        from "./core/game.js";
import { Input }       from "./core/input.js";
import { AssetLoader } from "./core/assets.js";
import { TitleScene }  from "./scenes/title.js";
import { LEVELS }      from "./level.js";
import { logEvent }    from "./logger.js";

const canvas = document.getElementById("game");
canvas.width  = CANVAS_W;
canvas.height = CANVAS_H;

const assets = new AssetLoader();
const input  = new Input();

Promise.all([
  assets.loadSprite("player", "/assets/player.png"),
  assets.loadSprite("coin",  "/assets/coin.png"),
  assets.loadSprite("spike", "/assets/spike.png"),
  // sound effects are synthesised at runtime (see core/assets.js) — no
  // audio files to preload.
  ...LEVELS.map((n) => assets.loadLevel(n, `/assets/levels/${n}.txt`)),
]).then(() => {
  const game = new Game({ canvas, assets, input });
  // Debug handle (same spirit as logger.js's window.getGameLog etc.) —
  // handy in DevTools and used by the Playwright progression test.
  if (typeof window !== "undefined") window.__game = game;
  game.setScene(new TitleScene(game));
  game.start();
  logEvent("session:start", { ua: navigator.userAgent });
});
