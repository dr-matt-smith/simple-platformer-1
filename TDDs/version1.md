version 1 - Claude demo
=======================

- I'll build a tiny but complete platformer in a single HTML file — player movement, jumping, coins to collect, spikes that hurt you, and a score. 
  - No build step, just open it in a browser.
  - Viewed 2 filesViewed 2 filesFor a Kaplay starter, the goal is showing what the library feels like, not making the framing chrome flashy. 
  - The Kaplay canvas should be the star. I'll keep the surrounding page tasteful but understated.
  - Created a file, ran a command, read a fileCreated a file, ran a command, read a fileSave the file, double-click it, and you've got a playable platformer. No npm, no bundler, no terminal. That's the whole "vanilla JS feel" pitch in action.

- A few things worth pointing out in the code:
  - The entire game is composition. Every line that says add([...]) builds a game object by listing its components — sprite, pos, area, body, color, plus string tags like "coin" or "spike". That's Kaplay's whole worldview: stop modeling your game as a class hierarchy, just describe what each thing has.
  - The physics is one component. body() gives you gravity, ground detection, and jump() for free. area() gives you a collider. Together they're maybe 0.1% of the code but doing 90% of the work.
  - Collisions are tag-based, which is the part that feels magical the first time. player.onCollide("coin", coin => …) — no manager, no listeners to register, no boilerplate. 
  - Anything tagged "coin" will fire that handler when the player touches it.
  
  - Scenes (scene("game", …), scene("win", …)) are just named functions. go("game") reruns the game scene from scratch, which is also how the R-to-restart works.
  
  - The bits I added beyond the absolute minimum that you'd actually want in a real project: double jump (the jumpsLeft counter, reset on onGround), fall-off-the-world detection, a shake() on death, and the win/lose scenes. All cheap, all readable.
  
- Things to try as next steps to get a feel for the API:
  - Add a second enemy type — give it a "spike" tag and it'll instantly hurt the player with zero extra wiring.
  
  - Make platforms move: add a pos mutation in onUpdate and watch Bean ride them. Kaplay handles the carrying for you when body() is involved.
  
  - Replace the colored shapes with sprites. loadSprite("coin", "your-image.png") then sprite("coin") instead of circle(8).
  
  - Try addLevel(["....", "..#.", "#####"], { ... }) — that's Kaplay's ASCII map syntax, which makes laying out levels almost embarrassingly fast.
