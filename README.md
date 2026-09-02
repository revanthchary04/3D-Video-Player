# 3D Player

A cinematic, offline-capable 3D video player built with **Next.js 15 + Tailwind CSS v4 + TypeScript**.

Canvas-based rendering pipeline supports real-time red-cyan anaglyph compositing for HSBS and VSBS 3D content — fully offline via PWA service worker.

---

## Setup

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000/).

For production:

```bash
npm run build
npm start
```

---

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `Space` or `K` | Play / Pause |
| `←` | Seek −5 seconds |
| `→` | Seek +5 seconds |
| `↑` | Seek +30 seconds |
| `↓` | Seek −30 seconds |
| `F` | Toggle fullscreen |
| `M` | Toggle mute |
| `C` | Toggle Red-Cyan anaglyph |
| `1` | Normal display mode |
| `2` | HSBS display mode |
| `3` | VSBS display mode |

---

## 3D Modes Explained

### Normal
Standard single-frame playback. When anaglyph is toggled on in Normal mode, a ~12px horizontal pixel offset creates a subtle depth effect using the red-cyan channel split.

### HSBS — Half Side-by-Side
The video contains both eye views placed side-by-side: left eye on the left half, right eye on the right half. Common format for 3D Blu-ray rips and SBS 3D content.

- **Normal color**: Each half is stretched to fill its side of the canvas.
- **Anaglyph on**: Left half's red channel + right half's green/blue channels are merged into a single full-frame anaglyph image. Wear red-cyan glasses.

### VSBS — Vertical Side-by-Side (Top/Bottom)
The video contains both eye views stacked: top = left eye, bottom = right eye. Common in certain 3D camera rigs and streaming formats.

Same anaglyph logic as HSBS, but extracted vertically.

---

## How Offline Works

1. On first load, the service worker (`public/sw.js`) caches the app shell (HTML, JS, CSS).
2. On subsequent visits, the app loads from cache even with no network.
3. Video files are opened via `URL.createObjectURL()` — they're read directly from your device and never uploaded or fetched over the network.

---

## Browser Compatibility

| Feature | Chrome | Firefox | Safari |
|---------|--------|---------|--------|
| Canvas rendering | ✅ | ✅ | ✅ |
| OffscreenCanvas | ✅ | ✅ | ✅ 16.4+ |
| MP4 / WebM / MOV | ✅ | ✅ | ✅ |
| MKV / AVI | ⚠️ codec dependent | ⚠️ | ❌ |
| PWA install | ✅ | ⚠️ | ✅ iOS 16.4+ |
| Fullscreen API | ✅ | ✅ | ✅ |

> **Note:** MKV and AVI playback depends on whether the browser's media engine supports the codec inside the container. H.264 MKV typically works in Chrome; VP9/AV1 in Firefox.

---

## Architecture

```
lib/anaglyphShader.ts       — Pure pixel manipulation (no dependencies)
hooks/use3DRenderer.ts      — requestAnimationFrame loop + canvas sizing
hooks/useVideoPlayer.ts     — Playback state machine (HTMLVideoElement events)
hooks/useKeyboardShortcuts.ts — Global key bindings

components/
  FileDropZone.tsx           — Drag-and-drop + file picker
  PlayerShell.tsx            — Orchestrator, fullscreen, auto-hide
  PlayerToolbar.tsx          — Mode selector + anaglyph toggle
  VideoControls.tsx          — Seek bar, volume, speed, fullscreen
```
