/**
 * Loads and stores game media. Sprites are HTMLImageElements keyed by
 * short names ("bean", "coin", ...). Sounds are HTMLAudioElements; on
 * playback we clone the element so rapid repeat triggers can overlap
 * instead of cutting each other off. Levels are raw text files keyed by
 * name ("level1", ...), parsed later by the scene that needs them.
 *
 * Usage: build one in main.js, await `Promise.all([loadSprite(...), ...])`,
 * then hand the instance to Game.
 */
export class AssetLoader {
  constructor() {
    this.sprites = {};
    this.sounds  = {};
    this.levels  = {};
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

  loadLevel(name, url) {
    return fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`failed to load level ${name}: HTTP ${r.status}`);
        return r.text();
      })
      .then((text) => { this.levels[name] = text; return text; });
  }

  sprite(name) { return this.sprites[name]; }
  level(name)  { return this.levels[name]; }

  play(name, { volume = 1 } = {}) {
    const src = this.sounds[name];
    if (!src) return;
    const clone = src.cloneNode();
    clone.volume = volume;
    clone.play().catch(() => {});
  }
}
