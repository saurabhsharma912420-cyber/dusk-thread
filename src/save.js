import { inPlayables, loadCloud, logWarning, saveCloud } from "./youtube.js";

// Best score only. Well under the 3 MiB saveData limit (and the 500 KiB guidance).
// Inside Playables this is the only store. Outside, localStorage matches the
// SDK reference example for when IN_PLAYABLES_ENV is false.
const LOCAL_KEY = "dusk-thread-save";
const MAX_BYTES = 3 * 1024 * 1024;

let best = 0;
let saveObj = { v: 1, best: 0 };
let loaded = false;
let chain = Promise.resolve();
let lastPayload = "";

function sanitize(value) {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(n, Number.MAX_SAFE_INTEGER);
}

// Accept this version and older shapes ({best} or {highScore}) without throwing.
function absorb(raw) {
  if (!raw) {
    saveObj = { v: 1, best: 0 };
    best = 0;
    return;
  }
  const data = JSON.parse(raw);
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("save shape");
  }
  saveObj = data;
  best = sanitize(data.best ?? data.highScore ?? 0);
  saveObj.best = best;
  saveObj.v = 1;
}

export function getBest() {
  return best;
}

export function initSave() {
  chain = chain.then(async () => {
    try {
      if (inPlayables()) {
        absorb(await loadCloud());
      } else {
        absorb(window.localStorage.getItem(LOCAL_KEY));
      }
    } catch {
      logWarning();
      saveObj = { v: 1, best: 0 };
      best = 0;
    }
    loaded = true;
    lastPayload = JSON.stringify(saveObj);
  });
  return chain;
}

export function setBest(score) {
  const next = sanitize(score);
  if (next <= best) return chain;
  best = next;
  saveObj.best = best;
  saveObj.v = 1;
  return persist();
}

export function flushSave() {
  return persist();
}

function persist() {
  chain = chain.then(async () => {
    if (!loaded) return;
    const payload = JSON.stringify(saveObj);
    if (payload === lastPayload) return;
    if (payload.length > MAX_BYTES) {
      logWarning();
      return;
    }
    if (typeof payload.isWellFormed === "function" && !payload.isWellFormed()) {
      logWarning();
      return;
    }
    try {
      if (inPlayables()) {
        await saveCloud(payload);
      } else {
        window.localStorage.setItem(LOCAL_KEY, payload);
      }
      lastPayload = payload;
    } catch {
      logWarning();
    }
  });
  return chain;
}
