import { test, expect } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const SHOTS_DIR  = resolve(__dirname, "screenshots");
const OUTPUT_DIR = resolve(__dirname, "output");

mkdirSync(SHOTS_DIR,  { recursive: true });
mkdirSync(OUTPUT_DIR, { recursive: true });

// Helper: wait for kaplay to finish booting (canvas appended + initial sprite frame drawn).
async function waitForGameReady(page) {
  await page.waitForFunction(() => {
    const canvas = document.querySelector("#game canvas");
    return canvas && canvas.width > 0;
  }, { timeout: 10_000 });
  // One extra frame for the initial sprite draw.
  await page.waitForTimeout(200);
}

test.beforeEach(async ({ page }) => {
  // Clear the persisted log before each test so we get a clean slice.
  await page.addInitScript(() => {
    try { localStorage.removeItem("gameLog"); } catch {}
  });
});

test("game loads and renders", async ({ page }) => {
  await page.goto("/");
  await waitForGameReady(page);

  await expect(page.locator("h1")).toContainText("coin run");
  await expect(page.locator("#game canvas")).toBeVisible();

  await page.screenshot({ path: `${SHOTS_DIR}/01_loaded.png`, fullPage: true });
});

test("player can move and jump (logged)", async ({ page }) => {
  await page.goto("/");
  await waitForGameReady(page);

  // Focus the canvas so kaplay's key handlers receive the events.
  await page.locator("#game canvas").click();

  await page.keyboard.press("Space");
  await page.waitForTimeout(120);
  await page.keyboard.press("Space");
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS_DIR}/02_after_jumps.png`, fullPage: true });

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
  await waitForGameReady(page);

  // Focus the canvas so kaplay's key handlers receive the events.
  await page.locator("#game canvas").click();
  await page.keyboard.press("KeyR");
  await page.waitForTimeout(200);

  const log = await page.evaluate(() => window.getGameLog());
  writeFileSync(`${OUTPUT_DIR}/game-log_restart.json`, JSON.stringify(log, null, 2));

  const restartEvents = log.filter(e => e.type === "input:restart");
  const sceneEnters   = log.filter(e => e.type === "scene:enter");
  expect(restartEvents.length).toBeGreaterThanOrEqual(1);
  // Initial enter + post-restart enter
  expect(sceneEnters.length).toBeGreaterThanOrEqual(2);
});
