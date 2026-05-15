/**
 * Loads and stores game media. Sprites are HTMLImageElements keyed by
 * short names ("bean", "coin", ...). Sounds are HTMLAudioElements; on
 * playback we clone the element so rapid repeat triggers can overlap
 * instead of cutting each other off.
 *
 * Usage: build one in main.js, await `Promise.all([loadSprite(...), ...])`,
 * then hand the instance to Game.
 */
export class AssetLoader {
  constructor() {
    this.sprites = {};
    this.sounds  = {};
  }

  loadSprite(name, url) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload  = () => { this.sprites[name] = img; res(img); };
      img.onerror = () => rej(new Error(`failed to load sprite ${name} from ${url}`));
      img.src = url;
    });
  }

  loadSound(name, url) {
    const audio = new Audio(url);
    this.sounds[name] = audio;
    return Promise.resolve(audio);
  }

  sprite(name) { return this.sprites[name]; }

  play(name, { volume = 1 } = {}) {
    const src = this.sounds[name];
    if (!src) return;
    const clone = src.cloneNode();
    clone.volume = volume;
    clone.play().catch(() => {});
  }
}
