# Midnight Junction

A 3D isometric city builder set in a rainy night district between dimensions. Lay streets out from a monumental gateway, place restaurants, bars and arcades, and watch people find them.

![The showcase district](docs/screenshots/01-district.jpg)

## Run it

Needs Node 20.19+ or 22.12+ and a browser with WebGL 2.

```
cd midnight-junction
npm install
npm run dev        # development, http://localhost:5173
npm run build      # one self-contained file: dist/index.html
npm run preview    # serve that build, http://localhost:4173
```

`dist/index.html` has no external requests. It can be hosted anywhere static.

## Play

- **New career**: 25,000 credits and an empty plot. The line under your credits is always the next goal.
- **Sandbox**: everything unlocked, no money limits, and time and weather controls in Settings.
- **Showcase**: a finished district with about 400 visitors. Changes there are not saved.

First steps: open Paths, drag a street down from the steps, then place a building with its entrance touching it. The entrance squares turn cyan when they meet a path and amber when they do not.

| Mouse and keys | |
| --- | --- |
| Drag, wheel, right drag | Move, zoom, turn and tilt |
| W A S D, Q E | Glide, turn |
| R, X, Ctrl+Z, Esc | Rotate, demolish, undo, step back |
| O, C, F, H | Overlays, cinematic mode, follow, hide interface |
| Space, 1, 2, 3 | Pause and speed |

Touch: one finger moves the view or draws a path, two fingers pinch and twist, a tap previews a building and the tick confirms it.

## Test

```
npx vitest run --dir tests                       # simulation, saves, GLB import
npm run build && npx vite preview --port 4173 &  # then:
npm run e2e                                      # drives the real interface in Chromium (needs Playwright)
```

More: [GAME_DESIGN](GAME_DESIGN.md), [ARCHITECTURE](ARCHITECTURE.md), [ASSET_GUIDE](ASSET_GUIDE.md), [PROGRESS](PROGRESS.md), [ROADMAP](ROADMAP.md).
