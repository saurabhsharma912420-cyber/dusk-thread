# Dusk Thread

Original HTML5 kite game built for YouTube Playables. Art and sound are generated in code. The Playables SDK is the only network request.

Live demo: https://saurabhsharma912420-cyber.github.io/dusk-thread/

## Run

Requires Node.js 18 or newer.

```bash
cd playable
npm install
npm run dev
```

Open the URL Vite prints. Drag sideways, or use Left and Right.

## Build

```bash
npm run build
npm run preview
```

`dist/index.html` is the build root. `npm run preview` sends the Playables Content-Security-Policy on `index.html` so missing local files show up before upload.

## Playables notes

The SDK script in `index.html` is `https://www.youtube.com/game_api/v1`, loaded before the game module, matching the current SDK reference.

Where the original brief and the docs disagreed, the docs won:

- Language comes from `ytgame.system.getLanguage()` only. `navigator.language` is not used. Hindi appears when that tag starts with `hi`. Outside YouTube the UI stays English.
- There is no in-game mute button and no quit button.
- `logError()` and `logWarning()` are called with no arguments, which is the current SDK signature.
- Inside Playables, best score is saved only with `saveData`, and only after `loadData` resolves. Outside Playables, `localStorage` is the fallback shown in the SDK reference.
- Esc never calls `preventDefault`.
- Pause and resume come from `onPause` and `onResume`. The Page Visibility API is not used.

## Docs

- [Game design](docs/GDD.md)
- [Certification checklist](docs/CERTIFICATION_CHECKLIST.md)
