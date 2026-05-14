// localStorage-backed event logger.
//
// Events are persisted across sessions under STORAGE_KEY so the user can
// accumulate data over multiple play-throughs and inspect it via DevTools
// (Application → Local Storage) or by reading STORAGE_KEY from JS.
//
// Each event: { t: <ms epoch>, type: <string>, scene?: <string>, data?: <object> }

const STORAGE_KEY = "gameLog";

function readLog() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeLog(entries) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // localStorage full or unavailable — fail silently so logging never breaks the game.
  }
}

let currentScene = null;

export function setScene(name) {
  currentScene = name;
}

export function logEvent(type, data) {
  const entry = { t: Date.now(), type };
  if (currentScene) entry.scene = currentScene;
  if (data !== undefined) entry.data = data;
  const log = readLog();
  log.push(entry);
  writeLog(log);
}

export function clearLog() {
  writeLog([]);
}

// Expose handy globals so the user can inspect / export the log in DevTools.
if (typeof window !== "undefined") {
  window.getGameLog   = readLog;
  window.clearGameLog = clearLog;
  window.exportGameLog = () => JSON.stringify(readLog(), null, 2);
}
