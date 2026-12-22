import { VIEW_H, VIEW_W } from '../constants';

export type C2D = CanvasRenderingContext2D;
export type Rng = () => number;

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function verticalGradient(
  ctx: C2D,
  y0: number,
  y1: number,
  stops: Array<[number, string]>,
): void {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [at, color] of stops) g.addColorStop(at, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

/** Soft additive-looking radial wash. `rgb` is "r,g,b". */
export function glowWash(
  ctx: C2D,
  x: number,
  y: number,
  radius: number,
  rgb: string,
  alpha = 1,
  squashY = 1,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, squashY);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
  g.addColorStop(0, `rgba(${rgb},${alpha})`);
  g.addColorStop(0.38, `rgba(${rgb},${alpha * 0.46})`);
  g.addColorStop(0.72, `rgba(${rgb},${alpha * 0.12})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
  ctx.restore();
}

export function scatterStars(
  ctx: C2D,
  rng: Rng,
  count: number,
  maxY: number,
  rgb = '214,238,236',
  maxAlpha = 0.55,
  maxRadius = 1.5,
): void {
  for (let i = 0; i < count; i++) {
    const x = rng() * VIEW_W;
    const y = rng() * maxY;
    const r = 0.35 + rng() * maxRadius;
    const a = 0.08 + rng() * maxAlpha;
    ctx.fillStyle = `rgba(${rgb},${a})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (r > 1.25 && rng() > 0.5) {
      ctx.strokeStyle = `rgba(${rgb},${a * 0.45})`;
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(x - r * 3.2, y);
      ctx.lineTo(x + r * 3.2, y);
      ctx.moveTo(x, y - r * 3.2);
      ctx.lineTo(x, y + r * 3.2);
      ctx.stroke();
    }
  }
}

export function softScrim(ctx: C2D, fromY: number, toY: number, rgb: string, a0: number, a1: number): void {
  const g = ctx.createLinearGradient(0, fromY, 0, toY);
  g.addColorStop(0, `rgba(${rgb},${a0})`);
  g.addColorStop(1, `rgba(${rgb},${a1})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, fromY, VIEW_W, toY - fromY);
}

/** Four-point sparkle used for stars, jewels and lamp flares. */
export function starGlint(ctx: C2D, x: number, y: number, r: number, rgb: string, alpha: number): void {
  if (alpha <= 0.01 || r <= 0.2) return;
  ctx.save();
  ctx.translate(x, y);
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.8);
  halo.addColorStop(0, rgba(rgb, alpha));
  halo.addColorStop(0.38, rgba(rgb, alpha * 0.3));
  halo.addColorStop(1, rgba(rgb, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.8, 0, Math.PI * 2);
  ctx.fill();
  const ray = (angle: number, len: number, width: number): void => {
    ctx.save();
    ctx.rotate(angle);
    const g = ctx.createLinearGradient(-len, 0, len, 0);
    g.addColorStop(0, rgba(rgb, 0));
    g.addColorStop(0.5, rgba(rgb, alpha * 0.9));
    g.addColorStop(1, rgba(rgb, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.quadraticCurveTo(0, -width, len, 0);
    ctx.quadraticCurveTo(0, width, -len, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  ray(0, r * 2.6, r * 0.15);
  ray(Math.PI / 2, r * 2.6, r * 0.15);
  ray(Math.PI / 4, r * 1.1, r * 0.1);
  ray(-Math.PI / 4, r * 1.1, r * 0.1);
  ctx.fillStyle = rgba('255,255,255', alpha);
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(0.6, r * 0.26), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function parseRgba(fill: string): { r: number; g: number; b: number; a: number } | null {
  const m = fill.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
  if (!m) return null;
  return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: m[4] === undefined ? 1 : Number(m[4]) };
}

/**
 * Carves an arcade silhouette: a top band with arched openings, leaving
 * columns between bays. Drawn into an offscreen layer so the openings are
 * genuinely transparent over the generated sky. `fadeUp` feathers the top
 * band upward into the ceiling shadow so it never reads as a hard seam.
 */
export function drawColonnade(
  ctx: C2D,
  opts: {
    topY: number;
    bayW: number;
    archW: number;
    springY: number;
    offset?: number;
    fill: string;
    fadeUp?: number;
  },
): void {
  const { topY, bayW, archW, springY, offset = 0, fill, fadeUp = 0 } = opts;
  const layer = document.createElement('canvas');
  layer.width = VIEW_W;
  layer.height = VIEW_H;
  const c = layer.getContext('2d');
  if (!c) return;
  if (fadeUp > 0) {
    const parsed = parseRgba(fill);
    if (parsed) {
      const g = c.createLinearGradient(0, topY - fadeUp, 0, topY);
      g.addColorStop(0, `rgba(${parsed.r},${parsed.g},${parsed.b},0)`);
      g.addColorStop(0.55, `rgba(${parsed.r},${parsed.g},${parsed.b},${parsed.a * 0.32})`);
      g.addColorStop(1, fill);
      c.fillStyle = g;
      c.fillRect(0, topY - fadeUp, VIEW_W, fadeUp);
    }
  }
  c.fillStyle = fill;
  c.fillRect(0, topY, VIEW_W, VIEW_H - topY);
  c.globalCompositeOperation = 'destination-out';
  for (let x = -offset; x < VIEW_W + bayW; x += bayW) {
    const ax = x + (bayW - archW) / 2;
    const r = archW / 2;
    c.beginPath();
    c.moveTo(ax, VIEW_H + 4);
    c.lineTo(ax, springY);
    c.arc(ax + r, springY, r, Math.PI, 0, false);
    c.lineTo(ax + archW, VIEW_H + 4);
    c.closePath();
    c.fill();
  }
  ctx.drawImage(layer, 0, 0);
}

/** Slender hanging lamp on a fine chain. */
export function drawHangingLamp(
  ctx: C2D,
  x: number,
  topY: number,
  drop: number,
  rgb: string,
  radius = 3.4,
): void {
  const y = topY + drop;
  ctx.strokeStyle = 'rgba(190,220,218,0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, topY);
  ctx.lineTo(x, y - radius);
  ctx.stroke();
  glowWash(ctx, x, y, radius * 15, rgb, 0.35);
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius * 2.6);
  g.addColorStop(0, `rgba(255,246,226,0.95)`);
  g.addColorStop(0.35, `rgba(${rgb},0.9)`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius * 2.6, 0, Math.PI * 2);
  ctx.fill();
}

/** A diagonal volumetric light shaft. */
export function lightShaft(
  ctx: C2D,
  pts: [number, number][],
  rgb: string,
  aTop: number,
  aBottom = 0,
): void {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    minY = Math.min(minY, p[1]);
    maxY = Math.max(maxY, p[1]);
  }
  const g = ctx.createLinearGradient(0, minY, 0, maxY);
  g.addColorStop(0, `rgba(${rgb},${aTop})`);
  g.addColorStop(0.55, `rgba(${rgb},${aTop * 0.4})`);
  g.addColorStop(1, `rgba(${rgb},${aBottom})`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fill();
}

/** Cog-wheel silhouette with holes and even-odd filling. */
export function drawGear(
  ctx: C2D,
  x: number,
  y: number,
  r: number,
  teeth: number,
  fill: string,
  rotation = 0,
  rimStroke?: string,
): void {
  const inner = r * 0.84;
  const steps = teeth * 4;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.beginPath();
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    const a0 = t * Math.PI * 2;
    const a1 = ((i + 0.55) / steps) * Math.PI * 2;
    const rad = i % 4 < 2 ? r : inner;
    const rad2 = i % 4 < 2 ? r : inner;
    ctx.lineTo(Math.cos(a0) * rad, Math.sin(a0) * rad);
    ctx.lineTo(Math.cos(a1) * rad2, Math.sin(a1) * rad2);
  }
  ctx.closePath();
  // Center hole.
  ctx.moveTo(r * 0.34, 0);
  ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2, true);
  // Lightening holes between hub and rim.
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    const hx = Math.cos(a) * r * 0.6;
    const hy = Math.sin(a) * r * 0.6;
    ctx.moveTo(hx + r * 0.13, hy);
    ctx.arc(hx, hy, r * 0.13, 0, Math.PI * 2, true);
  }
  ctx.fillStyle = fill;
  ctx.fill('evenodd');
  if (rimStroke) {
    ctx.strokeStyle = rimStroke;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, inner - 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
    ctx.stroke();
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.36);
      ctx.lineTo(Math.cos(a) * inner, Math.sin(a) * inner);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function polygon(ctx: C2D, pts: [number, number][], fill: string | CanvasGradient): void {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

export function rgba(rgb: string, a: number): string {
  return `rgba(${rgb},${a})`;
}
