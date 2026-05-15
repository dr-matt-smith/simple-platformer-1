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

// Advance from title scene into game scene.
async function startGame(page) {
  await page.locator("#game").click();
  await page.keyboard.press("Space");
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
  // title enter + initial game enter + post-restart game enter
  expect(sceneEnters.length).toBeGreaterThanOrEqual(3);
});
