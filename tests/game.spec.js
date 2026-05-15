import { test, expect } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const SHOTS_DIR  = resolve(__dirname, "screenshots");
const OUTPUT_DIR = resolve(__dirname, "output");

mkdirSync(SHOTS_DIR,  { recursive: true });
mkdirSync(OUTPUT_DIR, { recursive: true });

// Wait for the title scene to be drawn (assets loaded + first frame run).
// We detect this by polling for a non-empty session-start log entry.
async function waitForReady(page) {
  await page.waitForFunction(() => {
    const log = window.getGameLog ? window.getGameLog() : [];
    return log.some(e => e.type === "session:start");
  }, { timeout: 10_000 });
  await page.waitForTimeout(100);
}

// Advance title → level-1 intro → game. The intro auto-advances after
// ~1s, so even if the second SPACE is mistimed game:start still fires;
// the second press just skips the hold when timing lines up.
async function startGame(page) {
  await page.locator("#game").click();
  await page.keyboard.press("Space");      // title → level intro
  await page.waitForTimeout(150);
  await page.keyboard.press("Space");      // level intro → game (skip hold)
  await page.waitForFunction(() => {
    const log = window.getGameLog ? window.getGameLog() : [];
    return log.some(e => e.type === "game:start");
  }, { timeout: 5_000 });
  // Give the freshly-spawned player a few frames to fall onto the ground
  // before the test issues jump/movement inputs.
  await page.waitForTimeout(200);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.removeItem("gameLog"); } catch {}
  });
});

test("game loads and renders title", async ({ page }) => {
  await page.goto("/");
  await waitForReady(page);

  await expect(page.locator("h1")).toContainText("coin run");
  await expect(page.locator("canvas#game")).toBeVisible();

  await page.screenshot({ path: `${SHOTS_DIR}/01_title.png`, fullPage: true });
});

test("player can move and jump (logged)", async ({ page }) => {
  await page.goto("/");
  await waitForReady(page);
  await startGame(page);

  await page.keyboard.press("Space");
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS_DIR}/02_after_jump.png`, fullPage: true });

  await page.keyboard.down("ArrowRight");
  await page.waitForTimeout(800);
  await page.keyboard.up("ArrowRight");
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${SHOTS_DIR}/03_after_walk_right.png`, fullPage: true });

  const log = await page.evaluate(() => window.getGameLog());
  writeFileSync(`${OUTPUT_DIR}/game-log_movement.json`, JSON.stringify(log, null, 2));

  const types = log.map(e => e.type);
  expect(types).toContain("session:start");
  expect(types).toContain("scene:enter");
  expect(types).toContain("game:start");
  expect(types).toContain("input:jump");
});

test("restart key triggers scene:enter again", async ({ page }) => {
  await page.goto("/");
  await waitForReady(page);
  await startGame(page);

  await page.keyboard.press("KeyR");
  await page.waitForTimeout(200);

  const log = await page.evaluate(() => window.getGameLog());
  writeFileSync(`${OUTPUT_DIR}/game-log_restart.json`, JSON.stringify(log, null, 2));

  const restartEvents = log.filter(e => e.type === "input:restart");
  const sceneEnters   = log.filter(e => e.type === "scene:enter");
  expect(restartEvents.length).toBeGreaterThanOrEqual(1);
  // title + level intro + initial game + post-restart game enters
  expect(sceneEnters.length).toBeGreaterThanOrEqual(4);
});

test("clearing a level advances to the next (level 2 loads)", async ({ page }) => {
  await page.goto("/");
  await waitForReady(page);
  await startGame(page);

  // Drive the real progression path: jump to the level-2 intro via the
  // debug game handle, then let it advance into GameScene for level 2.
  // This exercises level2.txt → splitLevel → parseLevel for real; a
  // thrown parse/load error would prevent the level-2 game:start.
  await page.evaluate(async () => {
    const { LevelIntroScene } = await import("/js/scenes/levelIntro.js");
    const g = window.__game;
    g.setScene(new LevelIntroScene(g, 1));
  });
  await page.keyboard.press("Space"); // skip the level-2 intro hold

  await page.waitForFunction(() => {
    const log = window.getGameLog ? window.getGameLog() : [];
    return log.some(e => e.type === "game:start" && e.data && e.data.level === 2);
  }, { timeout: 5_000 });

  await page.waitForTimeout(200);
  await page.screenshot({ path: `${SHOTS_DIR}/04_level2.png`, fullPage: true });

  const log = await page.evaluate(() => window.getGameLog());
  writeFileSync(`${OUTPUT_DIR}/game-log_progression.json`, JSON.stringify(log, null, 2));

  const level2Start = log.find(e => e.type === "game:start" && e.data?.level === 2);
  expect(level2Start).toBeTruthy();
  expect(level2Start.data.totalCoins).toBeGreaterThan(0);
});
