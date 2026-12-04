# Dusk Thread certification checklist

Checked against the English Playables docs on 4 Dec 2026. The official test suite on developers.google.com needs a public HTTPS game URL, so the suite run is listed separately at the bottom.

Limits used: initial bundle must be under 30 MiB (should be under 15 MiB), each file should be under 512 KiB, total bundle must be under 250 MiB, cloud save must be under 3 MiB.

Built size: `dist/` is 14.7 KiB across 3 files. Largest file is 12.5 KiB. Gzip of the script is about 5.1 KiB.

## Integration

| Item | Status | Note |
| --- | --- | --- |
| SDK script loads before any game code | ✅ | `dist/index.html` puts `https://www.youtube.com/game_api/v1` first, with no `async` or `defer`. Confirmed in the browser: that script is `document.scripts[0]`. |
| `firstFrameReady` before `gameReady` | ✅ | `src/main.js` draws one frame, calls `firstFrameReady`, then calls `gameReady` only after language, save, and input are ready. |
| `gameReady` only when the player can interact | ✅ | No loading screen. The first browser snapshot already had the Pause button. |
| `sendScore` is an integer and matches the saved best | ✅ | On game over the game saves the best score, then sends that same integer. Browser runs showed Score and Best as the same number when the run set a new best (110, then 230). |
| `loadData` finishes before `saveData` | ✅ | Saves are queued on the load promise. |
| Cloud save is the only store inside Playables | ✅ | `localStorage` is used only when `IN_PLAYABLES_ENV` is false, matching the SDK example. Inside YouTube the SDK also disables `localStorage`. |
| Older save shapes do not crash | ✅ | Parser accepts `{best}` and `{highScore}` and keeps unknown fields. |
| Progress is saved when it matters | ✅ | Best score is written when it increases, on pause, and on game over. A reload kept best 230. |
| Audio follows `isAudioEnabled` and `onAudioEnabledChange` | ✅ | Output is suspended when YouTube reports audio off or the game is paused. No in-game mute button. |
| Pause and resume use only the SDK | ✅ | `onPause` stops the animation loop and audio. `onResume` starts them again. The Page Visibility API is not used. The pause screen held the score still until Resume or Esc. |
| Esc does not call `preventDefault` | ✅ | Esc closed the pause screen in the browser. The only `preventDefault` is on the canvas context menu. |

## Stability and performance

| Item | Status | Note |
| --- | --- | --- |
| Initial bundle under 30 MiB, aiming under 15 MiB | ✅ | 14.7 KiB total, about 6 KiB transferred with gzip. |
| Total bundle under 250 MiB | ✅ | Same three files. |
| Each file under 30 MiB, aiming under 512 KiB | ✅ | Largest file 12.5 KiB. |
| Save under 3 MiB, aiming under 500 KiB | ✅ | One small JSON object. |
| Interactive in under 5 seconds | ✅ | Pause was available on the first snapshot of the production build. |
| No consistent crash, heap under 512 MB | ✅ | Several full runs on desktop and phone sizes. Canvas backing store is capped at 2x. |
| Standards-based web APIs, no WASM, eval, or workers | ✅ | Canvas and WebAudio only. |
| Relative file paths only | ✅ | Built assets are `./assets/...`. |
| Safe file names | ✅ | Letters, numbers, `.`, `-`, `_`. |
| At most 8000 files | ✅ | 3 files. |

## Design

| Item | Status | Note |
| --- | --- | --- |
| Playable at very tall, square, and very wide ratios | ✅ | Checked at about 809×994, 390×844, 360×800, 360×1280, and 1280×360. The canvas matched the viewport each time. |
| Fills the viewport | ✅ | No letterbox inside the game viewport. |
| Does not lock orientation | ✅ | No orientation API. |
| Resize keeps the run | ✅ | Switching from 1280×360 to 360×1280 stayed on the same game-over screen. |
| Touch and mouse for every control | ✅ | Pointer events cover touch and mouse. Keyboard Left/Right and A/D also steer. |
| Esc closes the pause panel | ✅ | Tested. |
| Touch targets at least 48px | ✅ | Pause button measured 56×56. Resume, Again measured 52px tall. |
| Text stays sharp | ✅ | Canvas text is drawn in CSS pixels at the device pixel ratio, capped at 2. |
| No external links, share prompts, or extra legal agreement | ✅ | None in the UI. |
| No quit button, no icons that copy YouTube close, mute, or menu | ✅ | Pause is two bars at the bottom left, not an X, speaker, or three-dot menu. |
| A run has a clear end | ✅ | "String snapped" shows the score, the best score, and Again. The game is endless on purpose, so there is no separate campaign ending. |

## Language, privacy, money, safety

| Item | Status | Note |
| --- | --- | --- |
| English is supported | ✅ | Default copy. |
| Browser language APIs are not used | ✅ | No `navigator.language`. Hindi is used only when `getLanguage()` starts with `hi`. Outside YouTube the SDK does not return Hindi, so the tested UI was English. |
| No external calls except YouTube | ✅ | The only network URL is the Playables SDK script. |
| No personal data, login, clipboard, or QR code | ✅ | |
| Single page, minify only, no obfuscation | ✅ | esbuild minify. |
| No ads and no purchases | ✅ | Ads APIs are not called. |
| Suitable for a general 13+ audience, not made for kids | ✅ | No violence, no child-directed characters or copy. |
| Original art, audio, and name | ✅ | Canvas shapes and WebAudio tones. No downloaded assets. |
| WCAG effort | ✅ | Real buttons, visible focus, high-contrast labels, 52px controls. Steering itself is pointer or arrow keys on the canvas. |
| AGI accessibility tags on the Playables listing | ❌ | Those tags are chosen in the Developer Portal, which is not open yet. Do not guess them. |

## Test suite

| Item | Status | Note |
| --- | --- | --- |
| Official Playables SDK Test Suite | ✅ | Ran on 4 Dec 2026 against https://saurabhsharma912420-cyber.github.io/dusk-thread/ in the official suite. All shown checks passed: SDK first, initial bundle 5.71 KiB, `firstFrameReady` before `gameReady`, `gameReady` in 0.339s, cloud save 17 bytes (`{"v":1,"best":10}`), JS heap about 1.4 MiB, `sendScore` accepted 10. |
