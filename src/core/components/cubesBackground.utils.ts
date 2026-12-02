/**
 * Pure 2D pixel-art square geometry, orthogonal stepped backline tracks,
 * and down-to-up (big-to-small) layout definitions for CoreCubesBackground.
 */

export interface PixelRectSpec {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PixelSquareNodeSpec {
  id: string;
  /** Center X in 1600x1000 viewBox. */
  cx: number;
  /** Center Y in 1600x1000 viewBox. */
  cy: number;
  /** Side length in viewBox units (snapped to 4px pixel grid). Large at bottom, small at top. */
  size: number;
  /** Normalized height: 0 = bottom foundation, 1 = top apex. */
  elevation: number;
  prominence: 'anchor' | 'flank' | 'ambient';
  accented?: boolean;
  /** Direction of offset backline wireframe square (-1 left/up, 1 right/up). */
  backlineDir: -1 | 1;
}

export interface ComputedPixelSquare {
  id: string;
  elevation: number;
  prominence: 'anchor' | 'flank' | 'ambient';
  accented?: boolean;
  /** Primary 2D square bounds (pixel-snapped). */
  main: PixelRectSpec;
  /** Offset wireframe backline square bounds (pixel-snapped). */
  backline: PixelRectSpec;
  /** Pixel-art inner top/left highlight bars (for larger squares). */
  highlights: PixelRectSpec[];
  /** Pixel-art dither / detached pixel fragments rising off the square. */
  pixels: PixelRectSpec[];
  /** Connector ticks linking the main square to its offset backline square. */
  cornerTicks: PixelRectSpec[];
}

export interface OrthogonalBacklineTrack {
  id: string;
  /** Stepped 90-degree SVG path running bottom -> top. */
  d: string;
  /** Junction pixel nodes along the track. */
  nodes: PixelRectSpec[];
  /** Horizontal position (%) for subtle outer-flank impulse glint, if enabled. */
  xPercent: number;
  durationSec: number;
  delaySec: number;
  variant: 'primary' | 'secondary' | 'amber';
  isAmbient?: boolean;
  /** Only outer flank rails carry a faint upward impulse glint to keep center reading calm. */
  hasImpulseGlint?: boolean;
}

export const PIXEL_GRID_UNIT = 4;

export function snapToPixelGrid(value: number, unit = PIXEL_GRID_UNIT): number {
  return Math.round(value / unit) * unit;
}

/**
 * Builds pixel-snapped 2D square geometry with an offset backline frame,
 * stepped pixel-art highlights, and rising pixel fragments.
 */
export function buildPixelSquareGeometry(spec: PixelSquareNodeSpec): ComputedPixelSquare {
  const unit = PIXEL_GRID_UNIT;
  const s = Math.max(unit * 2, snapToPixelGrid(spec.size, unit));
  const half = snapToPixelGrid(s / 2, unit);
  const x = snapToPixelGrid(spec.cx - half, unit);
  const y = snapToPixelGrid(spec.cy - half, unit);

  const offset = s >= 64 ? unit * 3 : s >= 28 ? unit * 2 : unit;
  const bx = x + spec.backlineDir * offset;
  const by = y - offset;

  const highlights: PixelRectSpec[] = [];
  const pixels: PixelRectSpec[] = [];
  const cornerTicks: PixelRectSpec[] = [];

  if (s >= 24) {
    highlights.push({ x: x + unit, y: y + unit, w: Math.max(unit, s - unit * 3), h: unit });
    highlights.push({ x: x + unit, y: y + unit * 2, w: unit, h: Math.max(unit, s - unit * 4) });
  }

  if (s >= 48) {
    pixels.push({ x: x + s - unit * 3, y: y + s - unit * 2, w: unit, h: unit });
    pixels.push({ x: x + s - unit * 2, y: y + s - unit * 3, w: unit, h: unit });
    pixels.push({ x: x + s - unit * 4, y: y + s - unit * 3, w: unit, h: unit });
  }

  if (s >= 28) {
    pixels.push({
      x: x + snapToPixelGrid(s * 0.25, unit),
      y: y - offset - unit * 2,
      w: unit,
      h: unit,
    });
    pixels.push({
      x: x + snapToPixelGrid(s * 0.65, unit),
      y: y - offset - unit * 4,
      w: unit,
      h: unit,
    });
  } else if (s >= 12) {
    pixels.push({
      x: x + snapToPixelGrid(s * 0.5, unit),
      y: y - offset - unit * 2,
      w: unit,
      h: unit,
    });
  }

  cornerTicks.push({
    x: spec.backlineDir > 0 ? bx + s - unit : bx,
    y: by,
    w: unit,
    h: unit,
  });

  return {
    id: spec.id,
    elevation: spec.elevation,
    prominence: spec.prominence,
    accented: spec.accented,
    main: { x, y, w: s, h: s },
    backline: { x: bx, y: by, w: s, h: s },
    highlights,
    pixels,
    cornerTicks,
  };
}

/**
 * Curated 2D pixel-square composition in 1600x1000 viewBox:
 * Large grounded 2D squares at bottom -> medium -> small pixel fragments at top.
 */
export const PIXEL_SQUARE_NODES: ReadonlyArray<PixelSquareNodeSpec> = [
  // === LEFT OUTER FLANK (x ~ 84..128) ===
  { id: 'lo-1', cx: 96, cy: 896, size: 112, elevation: 0.05, prominence: 'anchor', accented: true, backlineDir: 1 },
  { id: 'lo-2', cx: 120, cy: 696, size: 76, elevation: 0.28, prominence: 'flank', backlineDir: -1 },
  { id: 'lo-3', cx: 92, cy: 504, size: 48, elevation: 0.49, prominence: 'flank', accented: true, backlineDir: 1 },
  { id: 'lo-4', cx: 116, cy: 332, size: 32, elevation: 0.67, prominence: 'flank', backlineDir: -1 },
  { id: 'lo-5', cx: 96, cy: 192, size: 20, elevation: 0.82, prominence: 'flank', backlineDir: 1 },
  { id: 'lo-6', cx: 108, cy: 88, size: 12, elevation: 0.94, prominence: 'flank', accented: true, backlineDir: -1 },

  // === LEFT INNER FLANK (x ~ 224..268) ===
  { id: 'li-1', cx: 248, cy: 844, size: 92, elevation: 0.11, prominence: 'anchor', backlineDir: -1 },
  { id: 'li-2', cx: 224, cy: 624, size: 60, elevation: 0.35, prominence: 'flank', accented: true, backlineDir: 1 },
  { id: 'li-3', cx: 264, cy: 432, size: 40, elevation: 0.56, prominence: 'flank', backlineDir: -1 },
  { id: 'li-4', cx: 236, cy: 260, size: 24, elevation: 0.75, prominence: 'flank', accented: true, backlineDir: 1 },
  { id: 'li-5', cx: 256, cy: 128, size: 12, elevation: 0.89, prominence: 'flank', backlineDir: -1 },

  // === LEFT MARGIN BRIDGE (x ~ 360..396) ===
  { id: 'lm-1', cx: 388, cy: 920, size: 72, elevation: 0.04, prominence: 'ambient', backlineDir: 1 },
  { id: 'lm-2', cx: 368, cy: 732, size: 48, elevation: 0.25, prominence: 'ambient', backlineDir: -1 },
  { id: 'lm-3', cx: 388, cy: 540, size: 32, elevation: 0.45, prominence: 'ambient', backlineDir: 1 },
  { id: 'lm-4', cx: 360, cy: 360, size: 20, elevation: 0.65, prominence: 'ambient', backlineDir: -1 },
  { id: 'lm-5', cx: 376, cy: 208, size: 12, elevation: 0.81, prominence: 'ambient', backlineDir: 1 },

  // === DEEP CENTER SUBTLE BACK-THREAD (x ~ 544 & 1056) ===
  { id: 'dc-1', cx: 544, cy: 888, size: 68, elevation: 0.08, prominence: 'ambient', backlineDir: -1 },
  { id: 'dc-2', cx: 560, cy: 632, size: 40, elevation: 0.34, prominence: 'ambient', backlineDir: 1 },
  { id: 'dc-3', cx: 544, cy: 380, size: 24, elevation: 0.61, prominence: 'ambient', backlineDir: -1 },
  { id: 'dc-4', cx: 1056, cy: 900, size: 68, elevation: 0.07, prominence: 'ambient', backlineDir: 1 },
  { id: 'dc-5', cx: 1040, cy: 640, size: 40, elevation: 0.33, prominence: 'ambient', backlineDir: -1 },
  { id: 'dc-6', cx: 1056, cy: 384, size: 24, elevation: 0.6, prominence: 'ambient', backlineDir: 1 },

  // === RIGHT MARGIN BRIDGE (x ~ 1204..1240) ===
  { id: 'rm-1', cx: 1212, cy: 916, size: 72, elevation: 0.05, prominence: 'ambient', backlineDir: -1 },
  { id: 'rm-2', cx: 1232, cy: 724, size: 48, elevation: 0.26, prominence: 'ambient', backlineDir: 1 },
  { id: 'rm-3', cx: 1212, cy: 528, size: 32, elevation: 0.46, prominence: 'ambient', backlineDir: -1 },
  { id: 'rm-4', cx: 1240, cy: 352, size: 20, elevation: 0.66, prominence: 'ambient', backlineDir: 1 },
  { id: 'rm-5', cx: 1224, cy: 196, size: 12, elevation: 0.82, prominence: 'ambient', backlineDir: -1 },

  // === RIGHT INNER FLANK (x ~ 1332..1376) ===
  { id: 'ri-1', cx: 1352, cy: 848, size: 96, elevation: 0.1, prominence: 'anchor', accented: true, backlineDir: 1 },
  { id: 'ri-2', cx: 1376, cy: 628, size: 60, elevation: 0.34, prominence: 'flank', backlineDir: -1 },
  { id: 'ri-3', cx: 1336, cy: 436, size: 40, elevation: 0.55, prominence: 'flank', accented: true, backlineDir: 1 },
  { id: 'ri-4', cx: 1364, cy: 264, size: 24, elevation: 0.74, prominence: 'flank', backlineDir: -1 },
  { id: 'ri-5', cx: 1344, cy: 132, size: 12, elevation: 0.88, prominence: 'flank', accented: true, backlineDir: 1 },

  // === RIGHT OUTER FLANK (x ~ 1472..1516) ===
  { id: 'ro-1', cx: 1504, cy: 900, size: 112, elevation: 0.04, prominence: 'anchor', backlineDir: -1 },
  { id: 'ro-2', cx: 1480, cy: 696, size: 76, elevation: 0.27, prominence: 'flank', accented: true, backlineDir: 1 },
  { id: 'ro-3', cx: 1508, cy: 504, size: 48, elevation: 0.48, prominence: 'flank', backlineDir: -1 },
  { id: 'ro-4', cx: 1484, cy: 332, size: 32, elevation: 0.67, prominence: 'flank', accented: true, backlineDir: 1 },
  { id: 'ro-5', cx: 1504, cy: 192, size: 20, elevation: 0.82, prominence: 'flank', backlineDir: -1 },
  { id: 'ro-6', cx: 1492, cy: 88, size: 12, elevation: 0.94, prominence: 'flank', backlineDir: 1 },
];

/**
 * Orthogonal 90-degree pixel-circuit backlines rising from bottom (y=1000) to top (y=0).
 */
export const ORTHOGONAL_BACKLINE_TRACKS: ReadonlyArray<OrthogonalBacklineTrack> = [
  {
    id: 'track-lo',
    d: 'M 96 1000 V 780 H 120 V 584 H 92 V 408 H 116 V 252 H 96 V 136 H 108 V 0',
    nodes: [
      { x: 94, y: 778, w: 4, h: 4 },
      { x: 118, y: 582, w: 4, h: 4 },
      { x: 90, y: 406, w: 4, h: 4 },
      { x: 114, y: 250, w: 4, h: 4 },
    ],
    xPercent: 6.2,
    durationSec: 15.5,
    delaySec: 0,
    variant: 'primary',
    hasImpulseGlint: true,
  },
  {
    id: 'track-li',
    d: 'M 248 1000 V 720 H 224 V 512 H 264 V 336 H 236 V 188 H 256 V 0',
    nodes: [
      { x: 246, y: 718, w: 4, h: 4 },
      { x: 222, y: 510, w: 4, h: 4 },
      { x: 262, y: 334, w: 4, h: 4 },
    ],
    xPercent: 15.5,
    durationSec: 18.0,
    delaySec: -6.5,
    variant: 'amber',
    hasImpulseGlint: true,
  },
  {
    id: 'track-lm',
    d: 'M 388 1000 V 816 H 368 V 624 H 388 V 436 H 360 V 272 H 376 V 0',
    nodes: [
      { x: 386, y: 814, w: 4, h: 4 },
      { x: 366, y: 622, w: 4, h: 4 },
    ],
    xPercent: 24.0,
    durationSec: 16.0,
    delaySec: -4.8,
    variant: 'secondary',
  },
  {
    id: 'track-dc-l',
    d: 'M 544 1000 V 748 H 560 V 496 H 544 V 0',
    nodes: [{ x: 542, y: 746, w: 4, h: 4 }],
    xPercent: 34.2,
    durationSec: 18.0,
    delaySec: -3.1,
    variant: 'secondary',
    isAmbient: true,
  },
  {
    id: 'track-dc-r',
    d: 'M 1056 1000 V 756 H 1040 V 504 H 1056 V 0',
    nodes: [{ x: 1054, y: 754, w: 4, h: 4 }],
    xPercent: 65.8,
    durationSec: 18.0,
    delaySec: -6.4,
    variant: 'secondary',
    isAmbient: true,
  },
  {
    id: 'track-rm',
    d: 'M 1212 1000 V 812 H 1232 V 616 H 1212 V 428 H 1240 V 264 H 1224 V 0',
    nodes: [
      { x: 1210, y: 810, w: 4, h: 4 },
      { x: 1230, y: 614, w: 4, h: 4 },
    ],
    xPercent: 76.0,
    durationSec: 16.0,
    delaySec: -1.7,
    variant: 'secondary',
  },
  {
    id: 'track-ri',
    d: 'M 1352 1000 V 724 H 1376 V 516 H 1336 V 340 H 1364 V 192 H 1344 V 0',
    nodes: [
      { x: 1350, y: 722, w: 4, h: 4 },
      { x: 1374, y: 514, w: 4, h: 4 },
      { x: 1334, y: 338, w: 4, h: 4 },
    ],
    xPercent: 84.5,
    durationSec: 17.5,
    delaySec: -11.0,
    variant: 'amber',
    hasImpulseGlint: true,
  },
  {
    id: 'track-ro',
    d: 'M 1504 1000 V 784 H 1480 V 588 H 1508 V 412 H 1484 V 256 H 1504 V 140 H 1492 V 0',
    nodes: [
      { x: 1502, y: 782, w: 4, h: 4 },
      { x: 1478, y: 586, w: 4, h: 4 },
      { x: 1506, y: 410, w: 4, h: 4 },
      { x: 1482, y: 254, w: 4, h: 4 },
    ],
    xPercent: 93.8,
    durationSec: 16.0,
    delaySec: -8.2,
    variant: 'primary',
    hasImpulseGlint: true,
  },
];

/**
 * Pixel-art stepped foundation blocks anchoring the bottom corners.
 */
export const PIXEL_FOUNDATION_BLOCKS: ReadonlyArray<PixelRectSpec> = [
  { x: 24, y: 972, w: 12, h: 12 },
  { x: 40, y: 960, w: 16, h: 16 },
  { x: 152, y: 968, w: 12, h: 12 },
  { x: 172, y: 980, w: 8, h: 8 },
  { x: 1420, y: 980, w: 8, h: 8 },
  { x: 1436, y: 968, w: 12, h: 12 },
  { x: 1544, y: 960, w: 16, h: 16 },
  { x: 1564, y: 972, w: 12, h: 12 },
];
