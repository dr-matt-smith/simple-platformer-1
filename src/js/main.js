import "../css/layout.css";
import "../css/game.css";
import { CANVAS_W, CANVAS_H } from "./constants.js";
import { Game }        from "./core/game.js";
import { Input }       from "./core/input.js";
import { AssetLoader } from "./core/assets.js";
import { TitleScene }  from "./scenes/title.js";
import { logEvent }    from "./logger.js";

const canvas = document.getElementById("game");
canvas.width  = CANVAS_W;
canvas.height = CANVAS_H;

const assets = new AssetLoader();
const input  = new Input();

Promise.all([
  assets.loadSprite("bean",  "/assets/bean.png"),
  assets.loadSprite("coin",  "/assets/coin.png"),
  assets.loadSprite("spike", "/assets/spike.png"),
  assets.loadSound ("coin",  "/assets/coin.mp3"),
]).then(() => {
  const game = new Game({ canvas, assets, input });
  game.setScene(new TitleScene(game));
  game.start();
  logEvent("session:start", { ua: navigator.userAgent });
});
