import { hexToRgb } from './colorUtils';

/**
 * 3D Shader & Video Display Pipeline
 *
 * DisplayMode controls HOW to extract left/right eyes from the source video:
 *   normal — single frame (no stereo source)
 *   hsbs   — Half Side-by-Side: left eye = left half, right eye = right half
 *   vsbs   — Vertical SBS: left eye = top half, right eye = bottom half
 *
 * ColorMode controls HOW to merge left+right eyes (when displayMode ≠ normal):
 *   off            — show left eye only, no merge
 *   original       — 50/50 alpha blend, full original colors
 *   red-cyan       — classic anaglyph (R←left, GB←right)
 *   yellow-magenta — yellow left, magenta right
 *   green-magenta  — green left, magenta right
 *   amber-blue     — amber left, blue right
 *   custom         — user-defined left & right eye filter colors (Custom L | R)
 *
 * VideoSizeMode controls aspect ratio & screen fit (MX Player style):
 *   fit      — Fit to screen with original aspect ratio (Letterbox/Pillarbox)
 *   stretch  — Stretch to 100% width and height
 *   crop     — Zoom to fill entire screen (no black bars, cropped edges)
 *   100%     — 1:1 original pixel scale
 *   16:9     — Force 16:9 aspect ratio
 *   4:3      — Force 4:3 aspect ratio
 *   custom   — Custom zoom level and pan offset
 */

// ─── OffscreenCanvas pool ────────────────────────────────────────────────────
let _leftOC: OffscreenCanvas | null = null;
let _rightOC: OffscreenCanvas | null = null;
let _mergeOC: OffscreenCanvas | null = null;
let _monoOC: OffscreenCanvas | null = null;

function getOffscreenPair(w: number, h: number): [OffscreenCanvas, OffscreenCanvas] {
  if (!_leftOC || _leftOC.width !== w || _leftOC.height !== h) {
    _leftOC = new OffscreenCanvas(w, h);
    _rightOC = new OffscreenCanvas(w, h);
  }
  return [_leftOC, _rightOC!];
}

function getMergeOffscreen(w: number, h: number): OffscreenCanvas {
  if (!_mergeOC || _mergeOC.width !== w || _mergeOC.height !== h) {
    _mergeOC = new OffscreenCanvas(w, h);
  }
  return _mergeOC;
}

function getMonoOffscreen(w: number, h: number): OffscreenCanvas {
  if (!_monoOC || _monoOC.width !== w || _monoOC.height !== h) {
    _monoOC = new OffscreenCanvas(w, h);
  }
  return _monoOC;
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
    const lGray = (ld[i] * 0.299 + ld[i+1] * 0.587 + ld[i+2] * 0.114);
    const rGray = (rd[i] * 0.299 + rd[i+1] * 0.587 + rd[i+2] * 0.114);
    od[i]     = Math.min(255, (lGray + rGray) * 0.5 | 0);
    od[i + 1] = lGray | 0;
    od[i + 2] = rGray | 0;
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

const MERGERS: Record<Exclude<ColorMode, 'off' | 'custom'>, PixelMerger> = {
  original:         mergeOriginal,
  'red-cyan':       mergeRedCyan,
  'yellow-magenta': mergeYellowMagenta,
  'green-magenta':  mergeGreenMagenta,
  'amber-blue':     mergeAmberBlue,
};

/**
 * Compute 16-bit fixed-point per-eye weights for one RGB channel.
 * When left + right exceed 1.0, weights are normalized proportionally so
 * highlights never clip while disjoint filters keep full intensity.
 */
function computeChannelScales(leftByte: number, rightByte: number): [number, number] {
  const l = leftByte / 255;
  const r = rightByte / 255;
  const sum = l + r;
  const wL = sum > 1 ? l / sum : l;
  const wR = sum > 1 ? r / sum : r;
  return [Math.round(wL * 65536), Math.round(wR * 65536)];
}

/** Merge left and right eyes using custom left/right hex filter colors */
export function mergeCustomEyes(
  ld: Uint8ClampedArray,
  rd: Uint8ClampedArray,
  od: Uint8ClampedArray,
  customColors: CustomEyeColors
): void {
  const left = hexToRgb(customColors.left);
  const right = hexToRgb(customColors.right);
  const [wLR, wRR] = computeChannelScales(left.r, right.r);
  const [wLG, wRG] = computeChannelScales(left.g, right.g);
  const [wLB, wRB] = computeChannelScales(left.b, right.b);

  for (let i = 0; i < od.length; i += 4) {
    od[i]     = (ld[i]     * wLR + rd[i]     * wRR + 32768) >> 16;
    od[i + 1] = (ld[i + 1] * wLG + rd[i + 1] * wRG + 32768) >> 16;
    od[i + 2] = (ld[i + 2] * wLB + rd[i + 2] * wRB + 32768) >> 16;
    od[i + 3] = 255;
  }
}

// ─── Public types ────────────────────────────────────────────────────

export type DisplayMode = 'normal' | 'hsbs' | 'vsbs';

export type ColorMode =
  | 'off'
  | 'original'
  | 'red-cyan'
  | 'yellow-magenta'
  | 'green-magenta'
  | 'amber-blue'
  | 'custom';

export interface CustomEyeColors {
  left: string;
  right: string;
}

export const DEFAULT_CUSTOM_COLORS: CustomEyeColors = {
  left: '#ff0000',
  right: '#00ffff',
};

export const COLOR_MODE_LABELS: Record<ColorMode, string> = {
  off:              'Off',
  original:         'Original',
  'red-cyan':       'Red-Cyan',
  'yellow-magenta': 'Yellow-Magenta',
  'green-magenta':  'Green-Magenta',
  'amber-blue':     'Amber-Blue',
  custom:           'Custom L | R',
};

export type VideoSizeMode = 'fit' | 'stretch' | 'crop' | '100%' | '16:9' | '4:3' | 'custom';

export const VIDEO_SIZE_CYCLE: VideoSizeMode[] = ['fit', 'stretch', 'crop', '100%', '16:9', '4:3'];

export const VIDEO_SIZE_LABELS: Record<VideoSizeMode, string> = {
  fit: 'Fit to screen',
  stretch: 'Stretch',
  crop: 'Crop',
  '100%': '100%',
  '16:9': '16:9',
  '4:3': '4:3',
  custom: 'Custom Zoom',
};

export interface VideoBounds {
  dx: number;
  dy: number;
  dw: number;
  dh: number;
}

export interface PanOffset {
  x: number;
  y: number;
}

// ─── Sizing & Aspect Ratio Bounds Calculator ─────────────────────────

export function calculateVideoBounds(
  canvasW: number,
  canvasH: number,
  videoW: number,
  videoH: number,
  displayMode: DisplayMode,
  sizeMode: VideoSizeMode,
  zoomLevel: number = 1,
  panOffset: PanOffset = { x: 0, y: 0 }
): VideoBounds {
  if (canvasW <= 0 || canvasH <= 0 || videoW <= 0 || videoH <= 0) {
    return { dx: 0, dy: 0, dw: canvasW, dh: canvasH };
  }

  const srcAspect = videoW / videoH;
  const canvasAspect = canvasW / canvasH;

  let dw = canvasW;
  let dh = canvasH;

  switch (sizeMode) {
    case 'fit': {
      if (canvasAspect > srcAspect) {
        dh = canvasH * zoomLevel;
        dw = dh * srcAspect;
      } else {
        dw = canvasW * zoomLevel;
        dh = dw / srcAspect;
      }
      break;
    }
    case 'stretch': {
      dw = canvasW * zoomLevel;
      dh = canvasH * zoomLevel;
      break;
    }
    case 'crop': {
      // Zoom to fill canvas completely without black bars
      if (canvasAspect > srcAspect) {
        dw = canvasW * zoomLevel;
        dh = dw / srcAspect;
      } else {
        dh = canvasH * zoomLevel;
        dw = dh * srcAspect;
      }
      break;
    }
    case '100%': {
      // 1:1 original pixel scale
      dw = videoW * zoomLevel;
      dh = videoH * zoomLevel;
      break;
    }
    case '16:9': {
      const targetAspect = 16 / 9;
      if (canvasAspect > targetAspect) {
        dh = canvasH * zoomLevel;
        dw = dh * targetAspect;
      } else {
        dw = canvasW * zoomLevel;
        dh = dw / targetAspect;
      }
      break;
    }
    case '4:3': {
      const targetAspect = 4 / 3;
      if (canvasAspect > targetAspect) {
        dh = canvasH * zoomLevel;
        dw = dh * targetAspect;
      } else {
        dw = canvasW * zoomLevel;
        dh = dw / targetAspect;
      }
      break;
    }
    case 'custom': {
      if (canvasAspect > srcAspect) {
        dh = canvasH * zoomLevel;
        dw = dh * srcAspect;
      } else {
        dw = canvasW * zoomLevel;
        dh = dw / srcAspect;
      }
      break;
    }
  }

  const dx = (canvasW - dw) / 2 + panOffset.x;
  const dy = (canvasH - dh) / 2 + panOffset.y;

  return { dx, dy, dw, dh };
}

// ─── Core render pipeline ────────────────────────────────────────────

function renderMerged(
  ctx: CanvasRenderingContext2D,
  lData: ImageData, rData: ImageData,
  srcW: number, srcH: number,
  dx: number, dy: number, dw: number, dh: number,
  merger: PixelMerger
) {
  const mergeOC = getMergeOffscreen(srcW, srcH);
  const mCtx = mergeOC.getContext('2d')!;
  const out = mCtx.createImageData(srcW, srcH);
  merger(lData.data, rData.data, out.data);
  mCtx.putImageData(out, 0, 0);
  ctx.drawImage(mergeOC, 0, 0, srcW, srcH, dx, dy, dw, dh);
}

// ─── Master dispatch ─────────────────────────────────────────────────

export function renderFrame(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  w: number,
  h: number,
  displayMode: DisplayMode,
  colorMode: ColorMode,
  sizeMode: VideoSizeMode = 'fit',
  zoomLevel: number = 1,
  panOffset: PanOffset = { x: 0, y: 0 },
  customColors: CustomEyeColors = DEFAULT_CUSTOM_COLORS
): void {
  if (video.readyState < 2) return;

  // Clear canvas background (letterbox/pillarbox fill)
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, w, h);

  // Compute destination bounds based on video sizing mode
  const { dx, dy, dw, dh } = calculateVideoBounds(
    w,
    h,
    video.videoWidth,
    video.videoHeight,
    displayMode,
    sizeMode,
    zoomLevel,
    panOffset
  );

  // Normal source — draw the raw frame into bounds
  if (displayMode === 'normal') {
    ctx.drawImage(video, 0, 0, video.videoWidth, video.videoHeight, dx, dy, dw, dh);
    return;
  }

  // HSBS / VSBS — extract eyes
  const [lData, rData, srcW, srcH] =
    displayMode === 'hsbs' ? extractHSBS(video) : extractVSBS(video);

  // No 3D merge requested — show left eye only into bounds
  if (colorMode === 'off') {
    const eyeOC = getMonoOffscreen(srcW, srcH);
    eyeOC.getContext('2d')!.putImageData(lData, 0, 0);
    ctx.drawImage(eyeOC, 0, 0, srcW, srcH, dx, dy, dw, dh);
    return;
  }

  // Custom L | R filter colors
  if (colorMode === 'custom') {
    renderMerged(ctx, lData, rData, srcW, srcH, dx, dy, dw, dh, (ld, rd, od) =>
      mergeCustomEyes(ld, rd, od, customColors)
    );
    return;
  }

  // Merge with selected preset color mode
  const merger = MERGERS[colorMode];
  if (!merger) {
    const eyeOC = getMonoOffscreen(srcW, srcH);
    eyeOC.getContext('2d')!.putImageData(lData, 0, 0);
    ctx.drawImage(eyeOC, 0, 0, srcW, srcH, dx, dy, dw, dh);
    return;
  }
  renderMerged(ctx, lData, rData, srcW, srcH, dx, dy, dw, dh, merger);
}
