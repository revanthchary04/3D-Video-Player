export interface RgbColor {
  r: number; // 0-255
  g: number; // 0-255
  b: number; // 0-255
}

export interface HsvColor {
  h: number; // 0-360
  s: number; // 0-1
  v: number; // 0-1
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

/**
 * Parse a user-entered color code (#RRGGBB, RRGGBB, #RGB, RGB, rgb(r,g,b), or r,g,b)
 * into a normalized lowercase #rrggbb hex string, or null if invalid.
 */
export function parseColorInput(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;

  const hex6 = /^#?([0-9a-fA-F]{6})$/.exec(s);
  if (hex6) {
    return `#${hex6[1].toLowerCase()}`;
  }

  const hex3 = /^#?([0-9a-fA-F]{3})$/.exec(s);
  if (hex3) {
    const [r, g, b] = hex3[1].toLowerCase().split('');
    return `#${r}${r}${g}${g}${b}${b}`;
  }

  const rgbMatch =
    /^(?:rgb\s*\(\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*\)|(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3}))$/i.exec(
      s
    );
  if (rgbMatch) {
    const r = Number(rgbMatch[1] ?? rgbMatch[4]);
    const g = Number(rgbMatch[2] ?? rgbMatch[5]);
    const b = Number(rgbMatch[3] ?? rgbMatch[6]);
    if (r <= 255 && g <= 255 && b <= 255) {
      return rgbToHex(r, g, b);
    }
  }

  return null;
}

/** Convert a #rrggbb (or #rgb) hex string into 0-255 RGB components. */
export function hexToRgb(hex: string): RgbColor {
  const normalized = parseColorInput(hex);
  if (!normalized) return { r: 0, g: 0, b: 0 };
  return {
    r: parseInt(normalized.slice(1, 3), 16),
    g: parseInt(normalized.slice(3, 5), 16),
    b: parseInt(normalized.slice(5, 7), 16),
  };
}

/** Convert 0-255 RGB components into a normalized lowercase #rrggbb hex string. */
export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => clampByte(n).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/** Convert 0-255 RGB components to HSV (h in 0-360, s & v in 0-1). */
export function rgbToHsv(r: number, g: number, b: number): HsvColor {
  const rn = clampByte(r) / 255;
  const gn = clampByte(g) / 255;
  const bn = clampByte(b) / 255;

  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === rn) {
      h = ((gn - bn) / d) % 6;
    } else if (max === gn) {
      h = (bn - rn) / d + 2;
    } else {
      h = (rn - gn) / d + 4;
    }
    h *= 60;
    if (h < 0) h += 360;
  }

  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

/** Convert HSV (h in 0-360, s & v in 0-1) to 0-255 RGB components. */
export function hsvToRgb(h: number, s: number, v: number): RgbColor {
  const hn = ((h % 360) + 360) % 360;
  const sn = Math.max(0, Math.min(1, s));
  const vn = Math.max(0, Math.min(1, v));

  const c = vn * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = vn - c;

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;

  if (hn < 60) {
    [r1, g1, b1] = [c, x, 0];
  } else if (hn < 120) {
    [r1, g1, b1] = [x, c, 0];
  } else if (hn < 180) {
    [r1, g1, b1] = [0, c, x];
  } else if (hn < 240) {
    [r1, g1, b1] = [0, x, c];
  } else if (hn < 300) {
    [r1, g1, b1] = [x, 0, c];
  } else {
    [r1, g1, b1] = [c, 0, x];
  }

  return {
    r: clampByte((r1 + m) * 255),
    g: clampByte((g1 + m) * 255),
    b: clampByte((b1 + m) * 255),
  };
}

