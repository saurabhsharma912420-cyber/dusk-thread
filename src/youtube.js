// Thin wrapper around the Playables SDK.
// Every call is a no-op when the SDK is missing, so the game still runs
// on GitHub Pages and in local preview.

export function sdk() {
  return typeof ytgame !== "undefined" ? ytgame : null;
}

export function inPlayables() {
  const yt = sdk();
  return !!(yt && yt.IN_PLAYABLES_ENV);
}

export function markFirstFrame() {
  const yt = sdk();
  if (yt?.game?.firstFrameReady) yt.game.firstFrameReady();
}

export function markGameReady() {
  const yt = sdk();
  if (yt?.game?.gameReady) yt.game.gameReady();
}

export function logError() {
  const yt = sdk();
  if (yt?.health?.logError) yt.health.logError();
}

export function logWarning() {
  const yt = sdk();
  if (yt?.health?.logWarning) yt.health.logWarning();
}

export function onPause(callback) {
  const yt = sdk();
  if (yt?.system?.onPause) yt.system.onPause(callback);
}

export function onResume(callback) {
  const yt = sdk();
  if (yt?.system?.onResume) yt.system.onResume(callback);
}

export function onAudioEnabledChange(callback) {
  const yt = sdk();
  if (yt?.system?.onAudioEnabledChange) yt.system.onAudioEnabledChange(callback);
}

// Inside YouTube, the mute button is the source of truth.
// Outside YouTube, audio stays available after a user gesture.
export function initialAudioEnabled() {
  const yt = sdk();
  if (yt?.IN_PLAYABLES_ENV && yt.system?.isAudioEnabled) {
    return !!yt.system.isAudioEnabled();
  }
  return true;
}

export async function readLanguage() {
  const yt = sdk();
  if (!yt?.system?.getLanguage) return "en";
  try {
    // Don't let a slow host message block gameReady past a few seconds.
    const tag = await Promise.race([
      yt.system.getLanguage(),
      new Promise((resolve) => setTimeout(() => resolve("en"), 2000)),
    ]);
    return tag || "en";
  } catch {
    logWarning();
    return "en";
  }
}

export async function loadCloud() {
  const yt = sdk();
  if (!inPlayables() || !yt?.game?.loadData) return null;
  return yt.game.loadData();
}

export async function saveCloud(data) {
  const yt = sdk();
  if (!inPlayables() || !yt?.game?.saveData) return;
  await yt.game.saveData(data);
}

export async function sendScore(value) {
  const yt = sdk();
  if (!yt?.engagement?.sendScore) return;
  const score = Math.round(Number(value));
  if (!Number.isSafeInteger(score)) return;
  try {
    await yt.engagement.sendScore({ value: score });
  } catch {
    if (inPlayables()) logWarning();
  }
}
