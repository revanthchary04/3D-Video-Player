/**
 * 3D Shader — pixel-level stereo rendering
 *
 * DisplayMode controls HOW to extract left/right eyes from the source video:
 *   normal — single frame (no stereo source)
 *   hsbs   — Half Side-by-Side: left eye = left half, right eye = right half
 *   vsbs   — Vertical SBS: left eye = top half, right eye = bottom half
 *
 * ColorMode controls HOW to merge left+right eyes (when displayMode ≠ normal):
 *   off           — show left eye only, no merge
 *   original      — 50/50 alpha blend, full original colors
 *   red-cyan      — classic anaglyph (R←left, GB←right)
 *   yellow-magenta — yellow left, magenta right
 *   green-magenta  — green left, magenta right
 *   amber-blue     — amber left, blue right
 */

// ─── OffscreenCanvas pool ────────────────────────────────────────────────────
let _leftOC: OffscreenCanvas | null = null;
let _rightOC: OffscreenCanvas | null = null;

function getOffscreenPair(w: number, h: number): [OffscreenCanvas, OffscreenCanvas] {
  if (!_leftOC || _leftOC.width !== w || _leftOC.height !== h) {
    _leftOC = new OffscreenCanvas(w, h);
    _rightOC = new OffscreenCanvas(w, h);
  }
  return [_leftOC, _rightOC!];
}

// ─── Eye extraction helpers ──────────────────────────────────────────────────

/** Extract left/right eye pixel data for HSBS source */
function extractHSBS(video: HTMLVideoElement): [ImageData, ImageData, number, number] {
  const hw = Math.floor(video.videoWidth / 2);
  const vh = video.videoHeight;
  const [lOC, rOC] = getOffscreenPair(hw, vh);
  const lCtx = lOC.getContext('2d')!;
  const rCtx = rOC.getContext('2d')!;
  lCtx.drawImage(video, 0, 0, hw, vh, 0, 0, hw, vh);
  rCtx.drawImage(video, hw, 0, hw, vh, 0, 0, hw, vh);
  return [lCtx.getImageData(0, 0, hw, vh), rCtx.getImageData(0, 0, hw, vh), hw, vh];
}

/** Extract left/right eye pixel data for VSBS source */
function extractVSBS(video: HTMLVideoElement): [ImageData, ImageData, number, number] {
  const vw = video.videoWidth;
  const hh = Math.floor(video.videoHeight / 2);
  const [lOC, rOC] = getOffscreenPair(vw, hh);
  const lCtx = lOC.getContext('2d')!;
  const rCtx = rOC.getContext('2d')!;
  lCtx.drawImage(video, 0, 0, vw, hh, 0, 0, vw, hh);
  rCtx.drawImage(video, 0, hh, vw, hh, 0, 0, vw, hh);
  return [lCtx.getImageData(0, 0, vw, hh), rCtx.getImageData(0, 0, vw, hh), vw, hh];
}

// ─── Merge functions (operate on raw pixel arrays) ──────────────────────────

type PixelMerger = (ld: Uint8ClampedArray, rd: Uint8ClampedArray, od: Uint8ClampedArray) => void;

/** Original: 50/50 blend, full colors */
const mergeOriginal: PixelMerger = (ld, rd, od) => {
  for (let i = 0; i < od.length; i += 4) {
    od[i]     = (ld[i]     + rd[i])     >> 1;
    od[i + 1] = (ld[i + 1] + rd[i + 1]) >> 1;
    od[i + 2] = (ld[i + 2] + rd[i + 2]) >> 1;
    od[i + 3] = 255;
  }
};

/** Red-Cyan: R←left, GB←right */
const mergeRedCyan: PixelMerger = (ld, rd, od) => {
  for (let i = 0; i < od.length; i += 4) {
    od[i]     = ld[i];
    od[i + 1] = rd[i + 1];
    od[i + 2] = rd[i + 2];
    od[i + 3] = 255;
  }
};

/** Yellow-Magenta: yellow = R+G left, magenta = R+B right */
const mergeYellowMagenta: PixelMerger = (ld, rd, od) => {
  for (let i = 0; i < od.length; i += 4) {
    // Left eye → yellow channel (R+G)
    const lGray = (ld[i] * 0.299 + ld[i+1] * 0.587 + ld[i+2] * 0.114);
    // Right eye → magenta channel (R+B)
    const rGray = (rd[i] * 0.299 + rd[i+1] * 0.587 + rd[i+2] * 0.114);
    od[i]     = Math.min(255, (lGray + rGray) * 0.5 | 0);  // R (both)
    od[i + 1] = lGray | 0;                                   // G (left only → yellow)
    od[i + 2] = rGray | 0;                                   // B (right only → magenta)
    od[i + 3] = 255;
  }
};

/** Green-Magenta: G←left, RB←right */
const mergeGreenMagenta: PixelMerger = (ld, rd, od) => {
  for (let i = 0; i < od.length; i += 4) {
    od[i]     = rd[i];
    od[i + 1] = ld[i + 1];
    od[i + 2] = rd[i + 2];
    od[i + 3] = 255;
  }
};

/** Amber-Blue: RG←left (warm), B←right */
const mergeAmberBlue: PixelMerger = (ld, rd, od) => {
  for (let i = 0; i < od.length; i += 4) {
    od[i]     = ld[i];
    od[i + 1] = ld[i + 1];
    od[i + 2] = rd[i + 2];
    od[i + 3] = 255;
  }
};

const MERGERS: Record<Exclude<ColorMode, 'off'>, PixelMerger> = {
  original:         mergeOriginal,
  'red-cyan':       mergeRedCyan,
  'yellow-magenta': mergeYellowMagenta,
  'green-magenta':  mergeGreenMagenta,
  'amber-blue':     mergeAmberBlue,
};

// ─── Core render pipeline ────────────────────────────────────────────────────

function renderMerged(
  ctx: CanvasRenderingContext2D,
  lData: ImageData, rData: ImageData,
  srcW: number, srcH: number,
  canvasW: number, canvasH: number,
  merger: PixelMerger
) {
  const mergeOC = new OffscreenCanvas(srcW, srcH);
  const mCtx = mergeOC.getContext('2d')!;
  const out = mCtx.createImageData(srcW, srcH);
  merger(lData.data, rData.data, out.data);
  mCtx.putImageData(out, 0, 0);
  ctx.drawImage(mergeOC, 0, 0, canvasW, canvasH);
}

// ─── Public types ────────────────────────────────────────────────────────────

export type DisplayMode = 'normal' | 'hsbs' | 'vsbs';

export type ColorMode =
  | 'off'
  | 'original'
  | 'red-cyan'
  | 'yellow-magenta'
  | 'green-magenta'
  | 'amber-blue';

export const COLOR_MODE_LABELS: Record<ColorMode, string> = {
  off:              'Off',
  original:         'Original',
  'red-cyan':       'Red-Cyan',
  'yellow-magenta': 'Yellow-Magenta',
  'green-magenta':  'Green-Magenta',
  'amber-blue':     'Amber-Blue',
};

// ─── Master dispatch ─────────────────────────────────────────────────────────

export function renderFrame(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  w: number,
  h: number,
  displayMode: DisplayMode,
  colorMode: ColorMode
): void {
  if (video.readyState < 2) return;

  // Normal source — just draw the raw frame
  if (displayMode === 'normal') {
    ctx.drawImage(video, 0, 0, w, h);
    return;
  }

  // HSBS / VSBS — extract eyes
  const [lData, rData, srcW, srcH] =
    displayMode === 'hsbs' ? extractHSBS(video) : extractVSBS(video);

  // No 3D merge requested — show left eye only, stretched
  if (colorMode === 'off') {
    const eyeOC = new OffscreenCanvas(srcW, srcH);
    eyeOC.getContext('2d')!.putImageData(lData, 0, 0);
    ctx.drawImage(eyeOC, 0, 0, w, h);
    return;
  }

  // Merge with selected color mode
  const merger = MERGERS[colorMode as Exclude<ColorMode, 'off'>];
  if (!merger) {
    // Fallback for stale/unknown colorMode values (e.g. after hot-reload)
    const eyeOC = new OffscreenCanvas(srcW, srcH);
    eyeOC.getContext('2d')!.putImageData(lData, 0, 0);
    ctx.drawImage(eyeOC, 0, 0, w, h);
    return;
  }
  renderMerged(ctx, lData, rData, srcW, srcH, w, h, merger);
}
