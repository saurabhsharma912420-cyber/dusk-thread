import "./style.css";
import { setAudioEnabled } from "./audio.js";
import { createGame } from "./game.js";
import { setLocale } from "./i18n.js";
import { initSave } from "./save.js";
import {
  initialAudioEnabled,
  logError,
  logWarning,
  markFirstFrame,
  markGameReady,
  onAudioEnabledChange,
  onPause,
  onResume,
  readLanguage,
} from "./youtube.js";

const canvas = document.getElementById("view");
const ui = document.getElementById("ui");
const game = createGame(canvas, ui);

let frameMarked = false;
let readyMarked = false;

window.addEventListener("error", () => {
  logError();
});
window.addEventListener("unhandledrejection", () => {
  logError();
});

// Register pause and mute before loading save data so an early YouTube
// pause is not missed. The page visibility API is not used.
setAudioEnabled(initialAudioEnabled());
onAudioEnabledChange((on) => setAudioEnabled(on));
onPause(() => game.systemPause());
onResume(() => game.systemResume());

game.bootFrame();
if (!frameMarked) {
  frameMarked = true;
  markFirstFrame();
}

boot();

async function boot() {
  try {
    setLocale(await readLanguage());
    await initSave();
    game.applyCopy();
    game.begin();
    if (!readyMarked) {
      readyMarked = true;
      markGameReady();
    }
  } catch {
    logWarning();
    game.applyCopy();
    game.begin();
    if (!readyMarked) {
      readyMarked = true;
      markGameReady();
    }
  }
}
