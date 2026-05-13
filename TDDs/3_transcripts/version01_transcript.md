version 1 — conversation transcript
===================================

Source: https://claude.ai/share/74a2ddbf-cc1a-4131-8ad7-7c937c1328a9
Captured from the prompt "I know about phaser, tell me more about Kaplay/Kaboom" onwards.

---

## 1. Tell me about Kaplay/Kaboom

**User (10:35):** I know about phaser, tell me more about Kaplay/Kaboom

**Assistant:** *Searched the web.* Here's the full picture.

**The naming situation**

Kaboom.js was a beloved little JS game library originally made by Tiga Wu at Replit. On 21 May 2024, after Replit laid off staff including Kaboom's creator and the project sat abandoned, the community forked it and rebranded as **Kaplay** — pronounced "kay-play." It's a true spiritual successor: `kaplay()` is just an alias for `kaboom()` and the goal for version 3001 was zero breaking changes. So if you ever read a Kaboom tutorial, every line of code still works in Kaplay.

**What makes it different from everything else we've discussed**

The philosophy is "library, not framework." You can pick and choose what to include in your game. You import it via npm, CDN, or a script tag, and start writing JS — much closer to the vanilla JS feel you originally asked about than ct.js's editor-based workflow.

The API is the selling point. It reads almost like pseudocode:

```js
kaplay()

loadSprite("bean", "bean.png")
setGravity(1000)

const player = add([
  sprite("bean"),
  pos(100, 200),
  area(),      // adds a collider
  body(),      // adds physics
  health(8),
  "player",    // tag
])

player.onCollide("spike", () => {
  player.hurt(1)
  shake(5)
})

onKeyPress("space", () => player.jump())
```

That's a working game loop. Everything is built around composing entities from a list of components — `sprite`, `pos`, `area`, `body`, `health`, tags. Kaplay uses a powerful component system to compose game objects and behaviors. It's a real ECS underneath, just with a much friendlier face than most ECS frameworks.

**Feature set**

The standard stuff is all there: ASCII map creation for levels, an ECS architecture, a powerful event system, arcade physics, and plenty of examples. TypeScript support is first-class. There's a unified input system that lets you bind "jump" once and have it work across keyboard, gamepad, and touch. Scenes, tweens, particles, sprite atlases handled automatically, audio, debug overlays, custom shaders.

It's not as feature-bloated as Phaser — no built-in Tiled importer of Phaser's caliber, no advanced physics like Matter.js out of the box (though plugins exist), no scene manager as elaborate. That's by design. Phaser is the kitchen sink; Kaplay is a sharp knife.

**Community and tooling**

Smaller than Phaser but very active. Discord is the hub. The official KAPLAYGround site is a live in-browser playground with dozens of examples you can edit and run — genuinely one of the best "learn by tinkering" experiences in any JS game lib. `create-kaplay` scaffolds a project. The npm package is regularly updated. JSLegendDev on YouTube has a ton of tutorial content (he's been making Kaboom/Kaplay content for years).

**Where it shines**

- Game jams and prototypes — you can have something playable in 30 minutes.
- Teaching kids or new programmers — the API is forgiving and reads naturally.
- Small-to-medium 2D games: platformers, top-down shooters, puzzle games, arcade stuff.
- You want vanilla JS feel (script tag works fine) but don't want to reinvent collision detection.

**Where it doesn't shine**

- Large, complex games with intricate state management — you'll end up bolting on architecture Kaplay didn't opine on.
- If you need heavy physics or tilemap features, Phaser still wins.
- Smaller ecosystem of plugins and Stack Overflow answers than Phaser.
- It's opinionated about the component pattern — if you hate that style, you'll fight it.

**Honest summary for your situation**

If your original "vanilla JS 2D games" pull was about simplicity and directness — script tag, write JS, see a game — Kaplay is the strongest middle ground I'd recommend. You keep the immediate "no build step required" feel, you get a real game library underneath, and the code reads more like what you'd write yourself than Phaser's class-heavy style. It's the option I'd reach for if I were starting a small 2D game today and didn't have a strong reason to pick something else.

Want me to put together a minimal Kaplay starter (single HTML file, no build step) so you can see what working in it actually feels like?

---

## 2. Build a starter

**User (10:37):** yes please

**Assistant:** On it. I'll build a tiny but complete platformer in a single HTML file — player movement, jumping, coins to collect, spikes that hurt you, and a score. No build step, just open it in a browser.

*Viewed 2 files.*

For a Kaplay starter, the goal is showing what the library feels like, not making the framing chrome flashy. The Kaplay canvas should be the star. I'll keep the surrounding page tasteful but understated.

*Created a file, ran a command, read a file.*

Save the file, double-click it, and you've got a playable platformer. No npm, no bundler, no terminal. That's the whole "vanilla JS feel" pitch in action.

**A few things worth pointing out in the code:**

- The entire game is composition. Every line that says `add([...])` builds a game object by listing its components — `sprite`, `pos`, `area`, `body`, `color`, plus string tags like `"coin"` or `"spike"`. That's Kaplay's whole worldview: stop modeling your game as a class hierarchy, just describe what each thing has.

- The physics is one component. `body()` gives you gravity, ground detection, and `jump()` for free. `area()` gives you a collider. Together they're maybe 0.1% of the code but doing 90% of the work.

- Collisions are tag-based, which is the part that feels magical the first time. `player.onCollide("coin", coin => …)` — no manager, no listeners to register, no boilerplate. Anything tagged `"coin"` will fire that handler when the player touches it.

- Scenes (`scene("game", …)`, `scene("win", …)`) are just named functions. `go("game")` reruns the game scene from scratch, which is also how the R-to-restart works.

- The bits I added beyond the absolute minimum that you'd actually want in a real project: double jump (the `jumpsLeft` counter, reset on `onGround`), fall-off-the-world detection, a `shake()` on death, and the win/lose scenes. All cheap, all readable.

**Things to try as next steps to get a feel for the API:**

- Add a second enemy type — give it a `"spike"` tag and it'll instantly hurt the player with zero extra wiring.
- Make platforms move: add a `pos` mutation in `onUpdate` and watch Bean ride them. Kaplay handles the carrying for you when `body()` is involved.
- Replace the colored shapes with sprites. `loadSprite("coin", "your-image.png")` then `sprite("coin")` instead of `circle(8)`.
- Try `addLevel(["....", "..#.", "#####"], { ... })` — that's Kaplay's ASCII map syntax, which makes laying out levels almost embarrassingly fast.

If you want, I can extend this into something bigger — a top-down game, a side-scroller with camera follow, or a level built from an ASCII map — just say the word.

---

## Artefact produced

`Kaplay starter` — single HTML file (code · HTML) — committed to the repo as `index.html`.

---

## Earlier context (preceding the captured slice)

The conversation before this prompt covered two other vanilla-JS 2D game options the user was weighing:
- **TCJSGame** — small one-person hobby engine; useful for reading the source as a learning exercise, but too tiny an ecosystem to build on.
- **ct.js** — full editor-based engine (PixiJS under the hood); a different category to vanilla JS, so the assistant flagged it as probably not the right fit for the user's "script tag and write JS" framing.

Those turns led into the Kaplay/Kaboom question that opens this transcript.
