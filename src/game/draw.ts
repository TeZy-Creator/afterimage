import type Phaser from 'phaser';
import { COLORS, PLAYER } from './constants';
import type {
  CrateState,
  EchoPose,
  GateState,
  PlatformState,
  PlateState,
  Rect,
  RelayState,
  TrajectorySample,
} from './types';
import type { ThemeStyle } from './themes';

type G = Phaser.GameObjects.Graphics;
type Pt = { x: number; y: number };

const TAU = Math.PI * 2;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function mix(a: number, b: number, t: number): number {
  const k = clamp(t, 0, 1);
  const ar = (a >> 16) & 0xff;
  const ag = (a >> 8) & 0xff;
  const ab = a & 0xff;
  const br = (b >> 16) & 0xff;
  const bg = (b >> 8) & 0xff;
  const bb = b & 0xff;
  return (
    (Math.round(ar + (br - ar) * k) << 16) |
    (Math.round(ag + (bg - ag) * k) << 8) |
    Math.round(ab + (bb - ab) * k)
  );
}

/** Banded vertical gradient that works in both WebGL and Canvas renderers. */
function vFill(
  g: G,
  x: number,
  y: number,
  w: number,
  h: number,
  top: number,
  bottom: number,
  aTop = 1,
  aBot = aTop,
  steps = 6,
): void {
  if (w <= 0 || h <= 0 || steps < 1) return;
  for (let i = 0; i < steps; i++) {
    const t = steps === 1 ? 0 : i / (steps - 1);
    const yy = y + (h * i) / steps;
    const hh = i === steps - 1 ? y + h - yy : h / steps + 0.55;
    g.fillStyle(mix(top, bottom, t), aTop + (aBot - aTop) * t).fillRect(x, yy, w, hh);
  }
}

function diamond(g: G, cx: number, cy: number, rx: number, ry: number): void {
  g.beginPath();
  g.moveTo(cx, cy - ry);
  g.lineTo(cx + rx, cy);
  g.lineTo(cx, cy + ry);
  g.lineTo(cx - rx, cy);
  g.closePath();
}

function fillDiamond(g: G, cx: number, cy: number, rx: number, ry: number, color: number, alpha: number): void {
  diamond(g, cx, cy, rx, ry);
  g.fillStyle(color, alpha);
  g.fillPath();
}

function strokeDiamond(g: G, cx: number, cy: number, rx: number, ry: number, width: number, color: number, alpha: number): void {
  diamond(g, cx, cy, rx, ry);
  g.lineStyle(width, color, alpha);
  g.strokePath();
}

function glint(g: G, x: number, y: number, r: number, color: number, alpha: number): void {
  if (alpha <= 0.02) return;
  g.fillStyle(color, alpha);
  g.fillRect(x - r, y - 0.6, r * 2, 1.2);
  g.fillRect(x - 0.6, y - r, 1.2, r * 2);
  g.fillStyle(0xffffff, alpha * 0.85);
  g.fillCircle(x, y, Math.max(0.6, r * 0.28));
}

// ------------------------------------------------------------------- stage

export function drawSolid(g: G, r: Rect, theme: ThemeStyle): void {
  const ledge = r.h <= 30;
  const deep = mix(theme.slabBase, 0x010406, 0.78);
  const lit = mix(theme.slabLip, theme.slabRim, 0.22);

  // Grounding shadow beneath the mass.
  if (ledge) {
    g.fillStyle(0x000000, 0.26).fillRect(r.x + 4, r.y + r.h, r.w - 8, 3);
    g.fillStyle(0x000000, 0.11).fillRect(r.x + 12, r.y + r.h + 3, r.w - 24, 3);
  } else {
    g.fillStyle(0x000000, 0.36).fillRect(r.x + 3, r.y + r.h, r.w - 6, 7);
    g.fillStyle(0x000000, 0.15).fillRect(r.x + 10, r.y + r.h + 7, r.w - 20, 5);
  }

  // Stone body.
  vFill(g, r.x, r.y, r.w, r.h, theme.slabBase, deep, 1, 1, ledge ? 4 : 7);

  if (ledge) {
    // Lit top face and bevelled edge.
    const face = Math.min(9, r.h * 0.62);
    vFill(g, r.x, r.y, r.w, face, lit, theme.slabMid, 1, 1, 4);
    g.fillStyle(theme.slabLip, 0.92).fillRect(r.x + 1, r.y + r.h - 3.5, r.w - 2, 3.5);
    g.fillStyle(0x000000, 0.32).fillRect(r.x + 1, r.y + r.h - 0.8, r.w - 2, 1);
    // Rim light, inner rule and bottom edge.
    g.fillStyle(theme.slabRim, 0.92).fillRect(r.x, r.y, r.w, 2);
    g.fillStyle(0xffffff, 0.4).fillRect(r.x + 1, r.y, r.w - 2, 1);
    g.fillStyle(theme.slabLine, 0.66).fillRect(r.x, r.y + 5, r.w, 1);
    g.fillStyle(theme.slabRim, 0.24).fillRect(r.x, r.y, 2, r.h);
    g.fillStyle(0x000000, 0.3).fillRect(r.x + r.w - 2.4, r.y, 2.4, r.h);

    // End bolts with bright cores.
    for (const bx of [r.x + 8, r.x + r.w - 8]) {
      g.fillStyle(0x02090c, 0.8).fillCircle(bx, r.y + 10.5, 2.4);
      g.fillStyle(theme.slabRim, 0.7).fillCircle(bx, r.y + 10.5, 1.4);
      g.fillStyle(0xffffff, 0.55).fillCircle(bx - 0.4, r.y + 10.1, 0.55);
    }
    // Small inlaid rune pips on wider ledges.
    if (r.w >= 130) {
      const inset = 22;
      const span = r.w - inset * 2;
      const count = Math.max(1, Math.floor(span / 64));
      for (let i = 0; i < count; i++) {
        const px = r.x + inset + (span * (i + 0.5)) / count;
        fillDiamond(g, px, r.y + 10.5, 2.6, 3.4, theme.slabRim, 0.42);
        fillDiamond(g, px, r.y + 10.5, 1, 1.4, 0xffffff, 0.36);
      }
    }
    return;
  }

  // ------------------------------------------------------------- tall masses
  const litH = Math.min(44, r.h * 0.34);
  vFill(g, r.x, r.y, r.w, litH, theme.slabLip, theme.slabBase, 1, 1, 6);
  vFill(g, r.x, r.y, r.w, Math.min(12, litH * 0.5), lit, theme.slabLip, 1, 1, 4);
  // Occlusion under the lip.
  g.fillStyle(0x000000, 0.26).fillRect(r.x, r.y + litH, r.w, 7);
  g.fillStyle(0x000000, 0.12).fillRect(r.x, r.y + litH + 7, r.w, 8);

  // Top rim, cornice and lower bevel.
  g.fillStyle(theme.slabRim, 0.92).fillRect(r.x, r.y, r.w, 2.2);
  g.fillStyle(0xffffff, 0.42).fillRect(r.x + 1, r.y, r.w - 2, 1);
  g.fillStyle(theme.slabLine, 0.62).fillRect(r.x, r.y + 7.5, r.w, 1);
  g.fillStyle(theme.slabLine, 0.28).fillRect(r.x, r.y + 11, r.w, 1.4);
  g.fillStyle(0x000000, 0.34).fillRect(r.x, r.y + r.h - 3, r.w, 3);
  g.fillStyle(theme.slabLine, 0.4).fillRect(r.x, r.y + r.h - 16, r.w, 1.2);
  g.fillStyle(0xffffff, 0.06).fillRect(r.x, r.y + r.h - 15, r.w, 1);
  // Side shading.
  g.fillStyle(theme.slabRim, 0.18).fillRect(r.x, r.y, 2.2, r.h);
  g.fillStyle(0x000000, 0.3).fillRect(r.x + r.w - 3, r.y, 3, r.h);

  // Vertical joints with a hairline of reflected light.
  if (r.w >= 86) {
    const seam = r.w > 500 ? 132 : 84;
    for (let sx = r.x + seam - 22; sx < r.x + r.w - 18; sx += seam) {
      const px = Math.round(sx);
      g.fillStyle(0x000000, 0.36).fillRect(px, r.y + 12, 1.2, r.h - 26);
      g.fillStyle(theme.slabRim, 0.1).fillRect(px + 1.2, r.y + 12, 1, r.h - 26);
      // rivets on the joints
      for (let py = r.y + 28; py < r.y + r.h - 26; py += 34) {
        g.fillStyle(theme.slabRim, 0.36).fillCircle(px - 3, py, 1.1);
      }
    }
  }

  // Recessed arch bays carved into large slabs.
  if (r.h >= 64) {
    const bayW = 48;
    const bayH = Math.min(72, r.h - 34);
    const top = r.y + 20;
    for (let sx = r.x + 26; sx + bayW + 18 < r.x + r.w; sx += 172) {
      const rad = { tl: 22, tr: 22, bl: 2, br: 2 };
      g.fillStyle(mix(deep, 0x000000, 0.35), 0.62).fillRoundedRect(sx, top, bayW, bayH, rad);
      g.lineStyle(1.4, theme.slabLine, 0.56).strokeRoundedRect(sx, top, bayW, bayH, rad);
      // inner reflected rim
      g.lineStyle(1, theme.slabRim, 0.22);
      g.beginPath();
      g.moveTo(sx + 4.5, top + bayH - 5);
      g.lineTo(sx + 4.5, top + 22);
      g.arc(sx + bayW / 2, top + 22, bayW / 2 - 4.5, Math.PI, TAU, false);
      g.lineTo(sx + bayW - 4.5, top + bayH - 5);
      g.strokePath();
      // keystone jewel
      fillDiamond(g, sx + bayW / 2, top + 13, 3, 4.2, theme.slabRim, 0.62);
      fillDiamond(g, sx + bayW / 2, top + 13, 1.2, 1.8, 0xffffff, 0.5);
      // base studs
      g.fillStyle(theme.slabLine, 0.7).fillCircle(sx + 7, top + bayH - 8, 1.5);
      g.fillStyle(theme.slabLine, 0.7).fillCircle(sx + bayW - 7, top + bayH - 8, 1.5);
    }
  }
}

export function drawPlatform(
  g: G,
  plat: PlatformState,
  theme: ThemeStyle,
  color: number,
  powered: boolean,
  time: number,
): void {
  const { x, y, w, h } = plat;
  const osc = plat.def.kind === 'osc';
  const rad = Math.min(7, h / 2 + 1);
  const pulse = 0.78 + 0.22 * Math.sin(time * 3 + plat.index * 1.4);

  // Soft under-shadow.
  g.fillStyle(0x000000, 0.24).fillRoundedRect(x + 2, y + h + 2, w - 4, 8, 4);
  g.fillStyle(0x000000, 0.36).fillRoundedRect(x + 4, y + h - 1, w - 8, 5, 2.5);

  // Body with metallic gradient.
  g.fillStyle(theme.slabBase, 1).fillRoundedRect(x, y, w, h, rad);
  const deep = mix(theme.slabBase, 0x010305, 0.62);
  vFill(g, x + 2, y + 3, w - 4, h - 4, theme.slabMid, deep, 1, 1, 5);
  // Lit deck.
  const deckH = Math.max(4, Math.min(7, h * 0.4));
  vFill(g, x + 4, y + 1.5, w - 8, deckH, mix(theme.slabLip, theme.slabRim, 0.38), theme.slabMid, 1, 1, 3);
  g.fillStyle(0x000000, 0.24).fillRect(x + 4, y + 2 + deckH, w - 8, 1.4);
  g.fillStyle(theme.slabLine, 0.6).fillRect(x + 6, y + Math.max(4, h * 0.46), w - 12, 1);

  // Luminous rim.
  const rimAlpha = osc ? 0.85 : powered ? 1 : 0.52;
  g.fillStyle(color, rimAlpha).fillRect(x + 5, y, w - 10, 2.2);
  g.fillStyle(0xffffff, (osc ? 0.24 : powered ? 0.58 * pulse : 0.14)).fillRect(x + 12, y, w - 24, 1.1);
  // Under rail glow.
  g.fillStyle(color, osc || powered ? 0.34 : 0.13).fillRect(x + 12, y + h - 2.2, w - 24, 1.6);
  g.fillStyle(0x000000, 0.34).fillRect(x + 10, y + h - 0.8, w - 20, 1);

  // End caps.
  for (const ex of [x, x + w - 16]) {
    g.fillStyle(0x000000, 0.3).fillRoundedRect(ex + 1, y + 2, 16, h + 4, 4);
    g.fillStyle(0x071318, 1).fillRoundedRect(ex, y - 2.5, 16, h + 5, 4);
    vFill(g, ex + 1.5, y - 1, 13, h + 2, mix(theme.slabLip, theme.slabRim, 0.2), theme.slabBase, 1, 1, 3);
    g.lineStyle(1.3, color, osc ? 0.68 : powered ? 0.95 : 0.42);
    g.strokeRoundedRect(ex, y - 2.5, 16, h + 5, 4);
    g.fillStyle(0x02090c, 0.9).fillCircle(ex + 8, y + h / 2, 3.4);
    g.fillStyle(color, powered || osc ? 0.95 : 0.42).fillCircle(ex + 8, y + h / 2, 1.9);
    g.fillStyle(0xffffff, powered || osc ? 0.85 * pulse : 0.25).fillCircle(ex + 7.5, y + h / 2 - 0.4, 0.75);
  }

  if (plat.def.kind === 'channel') {
    // Recessed conduit with a travelling charge.
    g.fillStyle(0x010507, 0.72).fillRoundedRect(x + 18, y + h - 7, w - 36, 4.4, 2.2);
    const glowA = 0.28 + (powered ? 0.52 * pulse : 0);
    g.fillStyle(color, glowA).fillRoundedRect(x + 19, y + h - 6.4, w - 38, 3.2, 1.6);
    g.fillStyle(0xffffff, powered ? 0.4 * pulse : 0.08).fillRect(x + 25, y + h - 5.6, w - 50, 0.9);
    if (powered) {
      const span = Math.max(1, w - 72);
      const px = x + 30 + ((time * 128 + plat.index * 61) % span);
      g.fillStyle(0xffffff, 0.78).fillRoundedRect(px, y + h - 6.4, 22, 2.6, 1.3);
      g.fillStyle(color, 0.45).fillRoundedRect(px - 8, y + h - 6.8, 38, 3.4, 1.7);
    }
    for (let sx = x + 27; sx < x + w - 26; sx += 26) {
      fillDiamond(g, sx, y + h / 2 - 0.5, 3.4, 2.2, color, powered ? 0.86 : 0.32);
      if (powered) fillDiamond(g, sx, y + h / 2 - 0.5, 1.2, 0.8, 0xffffff, 0.5);
    }
    // Deck rivets.
    for (let sx = x + 24; sx < x + w - 20; sx += 48) {
      g.fillStyle(0x02090c, 0.8).fillCircle(sx + 12, y + 3.2, 1.2);
    }
  } else {
    // Clockwork ticks along an oscillating slab.
    for (let sx = x + 24; sx < x + w - 22; sx += 20) {
      const litTick = Math.sin(time * 2.4 + sx * 0.09) > 0.1;
      g.fillStyle(color, litTick ? 0.82 : 0.28).fillRect(sx, y + 5.5, 1.8, h - 9);
      if (litTick) g.fillStyle(0xffffff, 0.38).fillRect(sx + 0.3, y + 5.5, 1.2, 1.5);
    }
    g.fillStyle(color, 0.58).fillRect(x + 20, y + h - 3.2, w - 40, 1.6);
    // Small cogs inside the deck.
    for (let sx = x + 34; sx < x + w - 28; sx += 44) {
      g.lineStyle(1.1, color, 0.42).strokeCircle(sx, y + h / 2 - 0.5, 3.1);
      g.fillStyle(color, 0.6).fillCircle(sx, y + h / 2 - 0.5, 1.1);
    }
  }
}

export function drawPlatformGuide(
  g: G,
  def: PlatformState['def'],
  color: number,
  time: number,
): void {
  const horizontal = def.axis === 'x';
  const x0 = def.x;
  const y0 = def.y + def.h / 2;
  const x1 = x0 + (horizontal ? def.distance : 0);
  const y1 = y0 + (horizontal ? 0 : def.distance);
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  if (len < 1) return;

  // Faint rail bed.
  g.lineStyle(5, color, 0.035).lineBetween(x0, y0, x1, y1);
  g.lineStyle(1, color, 0.1).lineBetween(x0, y0, x1, y1);

  const dash = 10;
  const gap = 12;
  const offset = (time * 18) % (dash + gap);
  g.lineStyle(3, color, 0.08);
  for (let d = -offset; d < len; d += dash + gap) {
    const a = clamp(d / len, 0, 1);
    const b = clamp((d + dash) / len, 0, 1);
    g.lineBetween(x0 + dx * a, y0 + dy * a, x0 + dx * b, y0 + dy * b);
  }
  g.lineStyle(1.2, color, 0.36);
  for (let d = -offset; d < len; d += dash + gap) {
    const a = clamp(d / len, 0, 1);
    const b = clamp((d + dash) / len, 0, 1);
    g.lineBetween(x0 + dx * a, y0 + dy * a, x0 + dx * b, y0 + dy * b);
  }
  // End stops.
  for (const [px, py] of [
    [x0, y0],
    [x1, y1],
  ]) {
    fillDiamond(g, px, py, 4.2, 4.2, color, 0.5);
    fillDiamond(g, px, py, 1.6, 1.6, 0xffffff, 0.55);
  }
}

export function drawPlate(g: G, plate: PlateState, color: number, time: number): void {
  const cx = plate.x + plate.w / 2;
  const press = plate.active ? 3.4 : 0;
  const top = plate.y + 4 + press;
  const pulse = 0.72 + 0.28 * Math.sin(time * 4 + plate.index);
  const w = plate.w;

  // Recess shadow.
  g.fillStyle(0x010507, 0.6).fillEllipse(cx, plate.y + 18.5, w + 14, 11);
  g.fillStyle(0x000000, 0.4).fillEllipse(cx, plate.y + 19.5, w - 2, 5.5);

  // Rising light column while held.
  if (plate.active) {
    vFill(g, plate.x + 16, top - 30, w - 32, 30, color, color, 0, 0.34 * pulse, 5);
    vFill(g, plate.x + 26, top - 18, w - 52, 18, 0xffffff, 0xffffff, 0, 0.2 * pulse, 3);
  }

  // Housing with bevel.
  g.fillStyle(0x040d11, 1).fillRoundedRect(plate.x + 1, top + 1, w - 2, 14.5, 6);
  vFill(g, plate.x + 3, top + 1.5, w - 6, 11, 0x17343d, 0x0a1b21, 1, 1, 4);
  g.fillStyle(0x2a5560, 0.5).fillRoundedRect(plate.x + 5, top + 2, w - 10, 2.4, 1.2);
  g.lineStyle(1.5, color, plate.active ? 0.98 : 0.5).strokeRoundedRect(plate.x + 1.5, top + 1, w - 3, 13.5, 6);
  g.fillStyle(0xffffff, plate.active ? 0.28 * pulse : 0.08).fillRect(plate.x + 10, top + 1.4, w - 20, 1);

  // Channel slot.
  g.fillStyle(0x010507, 0.9).fillRoundedRect(plate.x + 12, top + 5.4, w - 24, 5.2, 2.6);
  g.fillStyle(color, plate.active ? 0.98 : 0.32).fillRoundedRect(plate.x + 13, top + 6, w - 26, 4, 2);
  if (plate.active) {
    g.fillStyle(0xffffff, 0.82 * pulse).fillRoundedRect(plate.x + 18, top + 6.8, w - 36, 1.6, 0.8);
    g.fillStyle(color, 0.26 * pulse).fillRoundedRect(plate.x + 8, top + 4.4, w - 16, 7.2, 3.6);
    // inner glow bar
    g.fillStyle(0xffffff, 0.6).fillRoundedRect(plate.x + 13, top + 6, w - 26, 4, 2);
  }

  // End indicators.
  for (const px of [plate.x + 8.5, plate.x + w - 8.5]) {
    g.fillStyle(0x02090c, 0.95).fillCircle(px, top + 7.5, 2.6);
    g.fillStyle(color, plate.active ? 0.95 : 0.42).fillCircle(px, top + 7.5, 1.5);
    g.fillStyle(0xffffff, plate.active ? 0.85 * pulse : 0.2).fillCircle(px - 0.35, top + 7.15, 0.55);
  }
}

export function drawRelay(g: G, relay: RelayState, color: number, time: number): void {
  const cx = relay.x + relay.w / 2;
  const baseY = relay.y + relay.h;
  const cy = relay.y + 18;
  const on = relay.on;
  const pulse = 0.7 + 0.3 * Math.sin(time * 3.6 + relay.index);

  // Plinth.
  g.fillStyle(0x000000, 0.4).fillEllipse(cx, baseY + 1, 36, 8);
  g.fillStyle(0x040d11, 1).fillRoundedRect(cx - 15, baseY - 8.5, 30, 9, 2.8);
  vFill(g, cx - 13, baseY - 8, 26, 6, 0x17343d, 0x0a1b21, 1, 1, 3);
  g.lineStyle(1.3, color, on ? 0.85 : 0.28).strokeRoundedRect(cx - 15, baseY - 8.5, 30, 9, 2.8);
  g.fillStyle(color, on ? 0.9 : 0.3).fillRect(cx - 8, baseY - 2, 16, 1.6);

  // Stem.
  vFill(g, cx - 2.6, cy + 9, 5.2, baseY - cy - 15, 0x16313a, 0x071419, 1, 1, 3);
  g.lineStyle(1.1, color, on ? 0.85 : 0.3).lineBetween(cx - 2.6, cy + 10, cx - 2.6, baseY - 8);
  g.fillStyle(color, on ? 0.5 : 0.2).fillRect(cx + 1.4, cy + 12, 1, baseY - cy - 22);
  // Collars.
  g.fillStyle(0x0d2129, 1).fillRoundedRect(cx - 8, baseY - 17, 16, 4.4, 2);
  g.fillStyle(color, on ? 0.7 : 0.24).fillRect(cx - 6, baseY - 15.4, 12, 1);
  g.fillStyle(0x0d2129, 1).fillRoundedRect(cx - 6, cy + 15, 12, 3.4, 1.6);
  g.fillStyle(color, on ? 0.62 : 0.2).fillRect(cx - 4, cy + 16.2, 8, 0.9);

  // Tuning arcs.
  for (const [rad, a, off] of [
    [18, on ? 0.62 : 0.2, 0.06],
    [25, on ? 0.3 : 0.1, 0.1],
  ] as Array<[number, number, number]>) {
    g.lineStyle(1.3, color, a * (on ? 0.75 + 0.25 * pulse : 1));
    g.beginPath();
    g.arc(cx, cy, rad, Math.PI * 1.1 + off, Math.PI * 1.46 + off, false);
    g.strokePath();
    g.beginPath();
    g.arc(cx, cy, rad, Math.PI * 1.54 - off, Math.PI * 1.9 - off, false);
    g.strokePath();
  }

  // Glow pool behind the crystal when lit.
  if (on) {
    g.fillStyle(color, 0.14 * pulse).fillCircle(cx, cy, 22);
    g.fillStyle(color, 0.2 * pulse).fillCircle(cx, cy, 13);
  }

  // Faceted crystal.
  g.fillStyle(on ? mix(color, 0x000000, 0.25) : 0x0b1d24, 0.96);
  diamond(g, cx, cy, 10, 13.2);
  g.fillPath();
  // Light / dark facets.
  g.fillStyle(on ? mix(color, 0xffffff, 0.4) : 0x14323c, on ? 0.85 : 0.8).fillTriangle(cx, cy - 13.2, cx - 10, cy, cx, cy);
  g.fillStyle(on ? mix(color, 0x000000, 0.42) : 0x08161c, on ? 0.7 : 0.8).fillTriangle(cx, cy + 13.2, cx + 10, cy, cx, cy);
  g.fillStyle(on ? 0xffffff : color, on ? 0.36 * pulse : 0.16).fillTriangle(cx - 1, cy - 9, cx - 6, cy - 0.5, cx - 1, cy - 0.5);
  g.lineStyle(1.6, on ? 0xfff4df : color, on ? 0.95 : 0.42);
  diamond(g, cx, cy, 10, 13.2);
  g.strokePath();
  // Inner core.
  fillDiamond(g, cx, cy, 4.4, 6.6, on ? 0xffffff : color, on ? 0.9 * pulse : 0.3);
  fillDiamond(g, cx, cy, 2, 3, 0xffffff, on ? 0.95 : 0.14);
  // Specular streak.
  g.lineStyle(1, 0xffffff, on ? 0.62 : 0.18).lineBetween(cx - 3.4, cy - 7.5, cx - 0.6, cy - 10.5);

  if (on) {
    // Orbiting halo.
    const a = time * 1.7 + relay.index;
    g.save();
    g.translateCanvas(cx, cy);
    g.rotateCanvas(-0.22);
    g.lineStyle(1.1, color, 0.46).strokeEllipse(0, 0, 38, 12);
    g.restore();
    g.fillStyle(0xffffff, 0.9 * pulse).fillCircle(cx + Math.cos(a) * 18, cy + Math.sin(a) * 5.2, 1.5);
    glint(g, cx + 8, cy - 9, 3.2 + pulse * 1.4, 0xffffff, 0.6 * pulse);
  }
}

export function drawGate(g: G, gate: GateState, color: number, time: number): void {
  const { x, y, w } = gate;
  const cx = x + w / 2;
  const floorY = y + gate.h;
  const visH = Math.max(0, (1 - gate.open) * gate.h);
  const targetOn = gate.target;
  const pulse = 0.6 + 0.4 * Math.sin(time * 3 + gate.index * 1.3);

  // ------------------------------------------------------------ lintel emitter
  g.fillStyle(0x000000, 0.34).fillRoundedRect(x - 8, y - 9, w + 16, 8, 4);
  g.fillStyle(0x040d11, 1).fillRoundedRect(x - 10, y - 17, w + 20, 17, 4.5);
  vFill(g, x - 8, y - 16, w + 16, 12, 0x1a3a44, 0x0a1b21, 1, 1, 4);
  g.fillStyle(0x31626d, 0.45).fillRoundedRect(x - 7, y - 15.5, w + 14, 2.2, 1.1);
  g.lineStyle(1.3, color, targetOn ? 0.85 : 0.42).strokeRoundedRect(x - 10, y - 17, w + 20, 17, 4.5);
  // Side fins.
  for (const fx of [x - 15, x + w + 9]) {
    g.fillStyle(0x061116, 1).fillRoundedRect(fx, y - 12, 6, 10, 2);
    g.fillStyle(color, targetOn ? 0.8 : 0.3).fillRect(fx + 2, y - 9, 2, 4);
  }
  // Lens.
  g.fillStyle(0x02090c, 0.95).fillCircle(cx, y - 8, 6.2);
  g.fillStyle(color, targetOn ? 0.55 * pulse : 0.16).fillCircle(cx, y - 8, 5);
  fillDiamond(g, cx, y - 8, 5, 5, color, targetOn ? 0.96 : 0.46);
  fillDiamond(g, cx, y - 8, 2.2, 2.2, 0xffffff, targetOn ? 0.85 * pulse : 0.2);
  g.lineStyle(0.9, 0xffffff, targetOn ? 0.4 : 0.12).strokeCircle(cx, y - 8, 6.2);
  for (const px of [x - 3, x + w + 3]) {
    g.fillStyle(color, targetOn ? 0.85 : 0.38).fillCircle(px, y - 8, 1.5);
  }

  // -------------------------------------------------------- threshold socket
  g.fillStyle(0x040d11, 0.98).fillRoundedRect(x - 8, floorY - 4.5, w + 16, 8, 3);
  vFill(g, x - 6, floorY - 4, w + 12, 4, 0x18363f, 0x08181d, 1, 1, 3);
  g.lineStyle(1, color, targetOn ? 0.7 : 0.32).strokeRoundedRect(x - 8, floorY - 4.5, w + 16, 8, 3);
  g.fillStyle(color, targetOn ? 0.88 : 0.4).fillRect(x - 2, floorY + 2, w + 4, 2);
  g.fillStyle(0xffffff, targetOn ? 0.45 * pulse : 0.1).fillRect(x + 4, floorY + 2.2, w - 8, 0.9);

  if (visH > 1.5) {
    const bottom = y + visH;
    // Energy body: layered gradient, brighter near the emitter.
    vFill(g, x, y, w, visH, color, color, 0.17 + 0.04 * pulse, 0.04, 5);
    vFill(g, x + w * 0.3, y, w * 0.4, visH, color, color, 0.1 + 0.03 * pulse, 0.03, 4);
    // Edge beams with hot cores.
    g.fillStyle(color, 0.62).fillRect(x, y, 2.2, visH);
    g.fillStyle(color, 0.62).fillRect(x + w - 2.2, y, 2.2, visH);
    g.fillStyle(0xffffff, 0.26 * pulse + 0.1).fillRect(x + 0.6, y, 1, visH);
    g.fillStyle(0xffffff, 0.26 * pulse + 0.1).fillRect(x + w - 1.6, y, 1, visH);

    // Cross-lacing.
    const gap = 25;
    for (let ry = y + 12; ry < bottom - 4; ry += gap) {
      const a = 0.28 + 0.16 * Math.sin(ry * 0.07 + time * 2.4 + gate.index);
      g.fillStyle(color, a).fillRect(x + 2, ry, w - 4, 1.2);
      g.fillStyle(0xffffff, a * 0.45).fillRect(x + w * 0.32, ry, w * 0.36, 0.9);
    }

    // Slow shimmer band rising through the curtain.
    const bandY = y + ((time * 54 + gate.index * 47) % Math.max(1, visH));
    g.fillStyle(0xffffff, 0.16).fillRect(x + 2, bandY, w - 4, 2.2);
    g.fillStyle(color, 0.3).fillRect(x + 1, bandY - 3, w - 2, 8);

    // Living filaments: soft under-stroke + bright core.
    const filaments = 5;
    const steps = Math.max(2, Math.floor(visH / 11));
    for (let k = 0; k < filaments; k++) {
      const bx = x + w * (0.12 + k * 0.19);
      const pts: Pt[] = [{ x: bx, y: y + 2 }];
      for (let s = 1; s <= steps; s++) {
        const yy = Math.min(bottom - 1, y + 2 + (visH - 3) * (s / steps));
        const wob = Math.sin(yy * 0.085 + time * (2.4 + k * 0.25) + k * 1.9 + gate.index * 2.1) * (2.2 + k * 0.2);
        pts.push({ x: clamp(bx + wob, x + 1.8, x + w - 1.8), y: yy });
      }
      g.lineStyle(3.6, color, 0.14).strokePoints(pts, false);
      g.lineStyle(1.2, k % 2 === 0 ? 0xffffff : color, k % 2 === 0 ? 0.42 : 0.58).strokePoints(pts, false);
    }

    // Leading edge.
    g.fillStyle(color, 0.95).fillRect(x + 1, bottom - 3, w - 2, 3);
    g.fillStyle(0xffffff, 0.58 * pulse).fillRect(x + 5, bottom - 2.2, w - 10, 1.2);
    g.fillStyle(color, 0.24 * pulse).fillRect(x - 1, bottom - 5, w + 2, 9);
  }

  // Trailing sparks while opening or closing.
  if (gate.open > 0.02 && gate.open < 0.98) {
    const yy = floorY - gate.open * gate.h;
    g.fillStyle(color, 0.7).fillCircle(x + 3, yy, 1.6);
    g.fillStyle(0xffffff, 0.75).fillCircle(x + 3, yy, 0.8);
    g.fillCircle(x + w - 3, yy - 6, 1.2);
    g.fillStyle(color, 0.5).fillCircle(x + w - 5, yy - 15, 1);
    g.fillCircle(x + 5, yy - 21, 0.9);
  }
}

export function drawHazard(g: G, rect: Rect, time: number, seed: number): void {
  const baseY = rect.y + rect.h;
  // Trench floor.
  vFill(g, rect.x, baseY - 5, rect.w, 6, 0x3a110c, 0x160706, 0.9, 0.95, 3);
  g.fillStyle(COLORS.hazard, 0.46).fillRect(rect.x, baseY - 3.6, rect.w, 1.3);
  g.fillStyle(COLORS.hazardBright, 0.34).fillRect(rect.x + 8, baseY - 1.6, rect.w - 16, 0.9);

  // Under-glow on the floor.
  g.fillStyle(COLORS.hazard, 0.1).fillEllipse(rect.x + rect.w / 2, baseY + 0.5, rect.w + 26, 12);

  const spacing = 11;
  let i = 0;
  // Back row (shorter, darker shards).
  for (let sx = rect.x + 10; sx < rect.x + rect.w - 1; sx += spacing, i++) {
    const rnd = Math.abs(Math.sin(i * 1.71 + seed * 2.3));
    const hh = rect.h * (0.42 + 0.3 * rnd + 0.04 * Math.sin(time * 1.7 + i * 0.8 + seed));
    const top = baseY - Math.min(rect.h, hh);
    g.fillStyle(0x4a1812, 0.85).fillTriangle(sx - 4.4, baseY - 2, sx, top, sx + 0.6, baseY - 2);
    g.fillStyle(0x8a3424, 0.5).fillTriangle(sx - 4.4, baseY - 2, sx, top, sx - 1.2, baseY - 2);
  }
  // Front row (lit crystal facets).
  i = 0;
  for (let sx = rect.x + 5; sx < rect.x + rect.w - 1; sx += spacing, i++) {
    const rnd = Math.abs(Math.sin(i * 2.17 + seed * 3.1));
    const flick = 0.07 * Math.sin(time * 2.1 + i * 0.9 + seed);
    const hh = rect.h * (0.58 + 0.34 * rnd + flick);
    const top = baseY - Math.min(rect.h, hh);
    const half = 4.6 + (i % 3) * 0.9;
    // Base glow puddle.
    if (i % 3 === 0) {
      g.fillStyle(COLORS.hazard, 0.12).fillEllipse(sx, baseY - 2, half * 2.4, 7);
    }
    // Facets.
    g.fillStyle(0x7c2e22, 0.95).fillTriangle(sx - half, baseY - 2, sx, top, sx - 1, baseY - 2);
    g.fillStyle(COLORS.hazard, 0.96).fillTriangle(sx - 1, baseY - 2, sx, top, sx + half, baseY - 2);
    g.fillStyle(COLORS.hazardBright, 0.78).fillTriangle(sx - 1.2, top + hh * 0.42, sx, top, sx + 1.8, top + hh * 0.34);
    g.fillStyle(0xffffff, 0.55).fillTriangle(sx - 0.6, top + hh * 0.16, sx, top, sx + 0.7, top + hh * 0.12);
    // Edge highlight.
    g.fillStyle(0xffd0b4, 0.36).fillTriangle(sx + half, baseY - 2, sx, top, sx + half - 1.3, baseY - 2);
    g.lineStyle(0.8, COLORS.hazardBright, 0.3).lineBetween(sx, top, sx + half, baseY - 2);
    // Glinting tip.
    const tw = 0.5 + 0.5 * Math.sin(time * 3.2 + i * 1.7 + seed);
    if (tw > 0.55) glint(g, sx, top + 1, 2.2 + tw * 1.4, 0xfff0d8, (tw - 0.5) * 1.3);
  }
}

export function drawCrate(g: G, c: CrateState, time: number): void {
  const { x, y, w, h } = c;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const pulse = 0.72 + 0.28 * Math.sin(time * 3.2 + c.index * 2.1);

  // Layered contact shadow.
  g.fillStyle(0x010507, 0.5).fillEllipse(cx, y + h + 1.5, w + 8, 11);
  g.fillStyle(0x010507, 0.34).fillEllipse(cx, y + h + 1, w - 2, 6);

  // Body with metallic gradient.
  g.fillStyle(0x02090c, 1).fillRoundedRect(x - 0.8, y - 0.8, w + 1.6, h + 1.6, 6.8);
  vFill(g, x + 1.5, y + 1.5, w - 3, h - 3, 0x223c45, 0x0c1c22, 1, 1, 6);
  // Top bevel.
  vFill(g, x + 2.5, y + 2, w - 5, 13, 0x365a64, 0x1c333b, 1, 1, 4);
  g.fillStyle(0xffffff, 0.16).fillRect(x + 5, y + 2.2, w - 10, 1);
  // Recessed inner door.
  g.fillStyle(0x071317, 1).fillRoundedRect(x + 4.5, y + 18, w - 9, h - 23, 3.4);
  vFill(g, x + 5.5, y + 19, w - 11, h - 25, 0x0f242b, 0x050e12, 1, 1, 4);
  g.lineStyle(1.1, 0xf4b860, 0.28).strokeRoundedRect(x + 4.5, y + 18, w - 9, h - 23, 3.4);

  // Gilded frame.
  g.lineStyle(2.2, 0xd9a660, 0.92).strokeRoundedRect(x + 0.6, y + 0.6, w - 1.2, h - 1.2, 6.2);
  g.lineStyle(1, 0xffe2ad, 0.34).strokeRoundedRect(x + 2.6, y + 2.6, w - 5.2, h - 5.2, 4.8);
  // Lower trim.
  g.fillStyle(0xd9a660, 0.52).fillRect(x + 10, y + h - 4.6, w - 20, 1.2);
  g.fillStyle(0x000000, 0.3).fillRect(x + 8, y + h - 0.8, w - 16, 1);

  // Corner plates and rivets.
  for (const [ox, oy] of [
    [5, 5],
    [w - 5, 5],
    [5, h - 5],
    [w - 5, h - 5],
  ]) {
    g.fillStyle(0xf0c078, 0.9).fillCircle(x + ox, y + oy, 2);
    g.fillStyle(0x3a2611, 0.9).fillCircle(x + ox + 0.4, y + oy + 0.4, 0.8);
  }
  g.fillStyle(0xf0c078, 0.72);
  for (let sx = x + 14; sx < x + w - 10; sx += 11) {
    g.fillCircle(sx, y + 3.4, 0.9);
  }

  // Carved handles.
  g.lineStyle(2.2, 0xd9a660, 0.72).lineBetween(x + 13, y + 8, x + w - 13, y + 8);
  g.lineStyle(1, 0xffe3ae, 0.5).lineBetween(x + 14, y + 7, x + w - 14, y + 7);
  g.lineStyle(1.6, 0xd9a660, 0.5).lineBetween(x + 14, y + h - 7.5, x + w - 14, y + h - 7.5);
  // Side diamonds.
  for (const sx of [x + 9, x + w - 9]) {
    fillDiamond(g, sx, cy - 1, 2, 2.8, 0xf4b860, 0.5);
  }

  // Reliquary window.
  g.fillStyle(0x02090c, 0.95);
  diamond(g, cx, cy + 0.5, 14.6, 15.6);
  g.fillPath();
  strokeDiamond(g, cx, cy + 0.5, 14.6, 15.6, 1.6, 0xd9a660, 0.95);
  strokeDiamond(g, cx, cy + 0.5, 11.4, 12.4, 1, 0xffe3ae, 0.4);
  // Inner ember glow.
  g.fillStyle(COLORS.ember, 0.12 + 0.08 * pulse);
  diamond(g, cx, cy + 1, 13, 14);
  g.fillPath();
  fillDiamond(g, cx, cy + 1, 8.2, 9.6, COLORS.ember, 0.78 + 0.2 * pulse);
  fillDiamond(g, cx, cy + 1, 5.2, 6.2, COLORS.emberBright, 0.85);
  fillDiamond(g, cx, cy + 1, 2.6, 3.2, 0xffffff, 0.92 * pulse);
  // Window reflection.
  g.lineStyle(1, 0xffffff, 0.5).lineBetween(cx - 5.2, cy - 5.2, cx - 1.4, cy - 9.6);
  const gl = 0.5 + 0.5 * Math.sin(time * 2.7 + c.index * 1.4);
  if (gl > 0.6) glint(g, cx + 6.4, cy - 5.6, 3 + gl * 1.8, 0xfff3da, (gl - 0.55) * 1.6);
}

export function drawExit(g: G, exit: { x: number; y: number }, time: number, boost: number): void {
  const cx = exit.x;
  const baseY = exit.y;
  const cy = baseY - 36;
  const pulse = 0.72 + 0.28 * Math.sin(time * 2.4);
  const bright = 0.55 + boost * 0.45;

  // Upward light column fading into the dark.
  vFill(g, cx - 18, baseY - 132, 36, 126, 0xfff1d4, 0xfff1d4, 0, 0.14 + boost * 0.12, 6);
  vFill(g, cx - 7, baseY - 112, 14, 106, 0xfffaf0, 0xfffaf0, 0, 0.16 + boost * 0.12, 5);

  // Threshold steps.
  g.fillStyle(0x000000, 0.36).fillEllipse(cx, baseY + 1.5, 104, 10);
  g.fillStyle(0x040d11, 1).fillRoundedRect(cx - 42, baseY - 6.5, 84, 8, 3.5);
  vFill(g, cx - 40, baseY - 6, 80, 4, 0x1a3a44, 0x0a1b21, 1, 1, 3);
  g.lineStyle(1.1, COLORS.ember, 0.42 + boost * 0.3).strokeRoundedRect(cx - 42, baseY - 6.5, 84, 8, 3.5);
  g.fillStyle(COLORS.emberBright, 0.72 + boost * 0.28).fillRect(cx - 28, baseY - 2.2, 56, 2.6);
  g.fillStyle(0xffffff, 0.55 + boost * 0.3).fillRect(cx - 18, baseY - 1.7, 36, 1);
  g.fillStyle(COLORS.ember, 0.3 + boost * 0.2).fillEllipse(cx, baseY - 1.5, 74, 8);

  // Inner veil of light: nested ellipses.
  g.fillStyle(0xffe2a6, 0.1 + boost * 0.12 + 0.03 * pulse);
  g.beginPath();
  g.moveTo(cx - 21, baseY - 3);
  g.lineTo(cx - 21, cy - 10);
  g.arc(cx, cy - 10, 21, Math.PI, TAU, false);
  g.lineTo(cx + 21, baseY - 3);
  g.closePath();
  g.fillPath();
  const layers: Array<[number, number, number]> = [
    [46, 86, 0.07],
    [36, 72, 0.1],
    [26, 58, 0.16],
    [16, 42, 0.22],
  ];
  for (const [ew, eh, a] of layers) {
    g.fillStyle(0xfff4dd, (a + boost * 0.12) * (0.82 + 0.18 * pulse)).fillEllipse(cx, cy + 4, ew + boost * 10, eh + boost * 12);
  }
  g.fillStyle(0xffffff, 0.42 + boost * 0.3 + 0.08 * pulse).fillEllipse(cx, cy + 6, 12 + boost * 6, 32 + boost * 8);

  // Pillars.
  for (const sgn of [-1, 1]) {
    const sx = cx + sgn * 34;
    // Outer column.
    g.fillStyle(0x071318, 1).fillRect(sx - 3.4, cy - 6, 6.8, baseY - cy - 2);
    vFill(g, sx - 1.2, cy - 5, 2.4, baseY - cy - 4, 0x23434c, 0x0b1a20, 1, 1, 3);
    g.fillStyle(COLORS.ember, 0.62 + boost * 0.3).fillRect(sx + sgn * 2.2 - 0.6, cy - 4, 1.2, baseY - cy - 6);
    // Capital and plinth.
    g.fillStyle(0x071318, 1).fillRoundedRect(sx - 5.5, cy - 11, 11, 6, 2);
    g.lineStyle(1.1, COLORS.ember, 0.72 + boost * 0.25).strokeRoundedRect(sx - 5.5, cy - 11, 11, 6, 2);
    g.fillStyle(0x071318, 1).fillRoundedRect(sx - 6, baseY - 9, 12, 8.5, 2.5);
    g.lineStyle(1.2, COLORS.ember, 0.62 + boost * 0.3).strokeRoundedRect(sx - 6, baseY - 9, 12, 8.5, 2.5);
    g.fillStyle(COLORS.emberBright, 0.72 + boost * 0.28).fillCircle(sx, baseY - 5.5, 2.1);
    g.fillStyle(0xffffff, 0.72).fillCircle(sx - 0.4, baseY - 5.9, 0.75);
    // Inner slim light pillar.
    g.lineStyle(1, 0xfff0d2, 0.38 + boost * 0.3).lineBetween(cx + sgn * 27, baseY - 18, cx + sgn * 27, cy - 4);
  }

  // Arch rings.
  g.lineStyle(1.6, COLORS.ember, 0.3 + boost * 0.25);
  g.beginPath();
  g.arc(cx, cy - 10, 37, Math.PI, TAU, false);
  g.strokePath();
  g.lineStyle(2.2, COLORS.ember, 0.72 + boost * 0.28);
  g.beginPath();
  g.arc(cx, cy - 10, 32, Math.PI, TAU, false);
  g.strokePath();
  g.lineStyle(1.2, 0xfff0d2, 0.48 + boost * 0.32);
  g.beginPath();
  g.arc(cx, cy - 10, 28, Math.PI, TAU, false);
  g.strokePath();
  // Rune ticks along the arch.
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI + (i / 8) * Math.PI;
    const r0 = 32;
    const r1 = i % 2 === 0 ? 38 : 35.5;
    g.lineStyle(1, COLORS.emberBright, 0.34 + boost * 0.3);
    g.lineBetween(cx + Math.cos(a) * r0, cy - 10 + Math.sin(a) * r0, cx + Math.cos(a) * r1, cy - 10 + Math.sin(a) * r1);
  }

  // Keystone diamond.
  g.fillStyle(0x071318, 1).fillCircle(cx, cy - 43.5, 7);
  g.lineStyle(1.1, COLORS.ember, 0.6 + boost * 0.3).strokeCircle(cx, cy - 43.5, 7);
  fillDiamond(g, cx, cy - 43.5, 5, 6.6, COLORS.emberBright, 0.9 + boost * 0.1);
  fillDiamond(g, cx, cy - 43.5, 2.2, 3, 0xffffff, 0.9);
  glint(g, cx, cy - 43.5, 6 + pulse * 2.4, 0xfff6e2, 0.42 + boost * 0.3);

  // Orbiting astrolabe rings.
  g.save();
  g.translateCanvas(cx, cy + 2);
  g.rotateCanvas(-0.26 + Math.sin(time * 0.4) * 0.1);
  g.lineStyle(1.6, COLORS.ember, 0.3 + boost * 0.25).strokeEllipse(0, 0, 92, 30);
  g.lineStyle(1.2, COLORS.ember, 0.46 + boost * 0.3).strokeEllipse(0, 0, 86, 26);
  g.restore();
  g.save();
  g.translateCanvas(cx, cy + 2);
  g.rotateCanvas(0.34 + Math.cos(time * 0.33) * 0.08);
  g.lineStyle(1.1, COLORS.ember, 0.26 + boost * 0.2).strokeEllipse(0, 0, 64, 19);
  g.restore();
  // Travelling lights on the rings.
  const a = time * 0.9;
  const ox = Math.cos(a) * 43;
  const oy = Math.sin(a) * 13;
  g.fillStyle(0xfff4dd, 0.92).fillCircle(cx + ox, cy + 2 + oy, 2);
  g.fillStyle(COLORS.emberBright, 0.6).fillCircle(cx + ox, cy + 2 + oy, 4.4);
  const b = time * 0.64 + 2.2;
  g.fillStyle(0xfff4dd, 0.8).fillCircle(cx + Math.cos(b) * 32, cy + 2 + Math.sin(b) * 9.5, 1.5);
  // Free-floating orbit motes.
  for (let k = 0; k < 2; k++) {
    const ang = time * (0.8 + k * 0.24) + k * 2.6;
    fillDiamond(g, cx + Math.cos(ang) * (48 + k * 8), cy - 2 + Math.sin(ang) * 14, 2, 2.8, 0xfff1d4, 0.62 + boost * 0.3);
  }
  void bright;
}

// --------------------------------------------------------------- characters

function drawScarf(
  g: G,
  cx: number,
  sy: number,
  dir: 1 | -1,
  grounded: boolean,
  moving: boolean,
  time: number,
  strength: number,
  color: number,
  hi: number,
  alpha: number,
): void {
  const flap = grounded ? (moving ? 1 : 0.36) : 1.2;
  const back = -dir;
  const wave = Math.sin(time * 7.2) * 2.8;
  const pts: Pt[] = [
    { x: cx, y: sy },
    { x: cx + back * (8 + flap * 3), y: sy + 1.2 + Math.sin(time * 6.2) * 1.6 * flap },
    { x: cx + back * (16 + flap * 4), y: sy + 3.6 - flap * 2.2 + wave },
    { x: cx + back * (24 + flap * 3.6), y: sy + 4.8 + flap * 2.2 + wave * 1.5 },
    { x: cx + back * (31 + flap * 3.4), y: sy + 3.4 + flap * 3.4 + wave * 2.2 },
  ];
  // Soft under-glow, main ribbon and bright edge highlight.
  g.lineStyle(7.2, color, 0.16 * alpha).strokePoints(pts, false);
  g.lineStyle(4.4, color, 0.92 * alpha).strokePoints(pts, false);
  const hiPts: Pt[] = pts.map((p, i) => ({ x: p.x + back * i * 0.9, y: p.y - 1.1 }));
  g.lineStyle(1.6, hi, 0.82 * alpha).strokePoints(hiPts, false);
  // Secondary trailing ribbon.
  const lower: Pt[] = pts.map((p, i) => ({ x: p.x * 0.96 + cx * 0.04, y: p.y + 2.4 + i * 0.35 }));
  g.lineStyle(2.2, color, 0.5 * alpha).strokePoints(lower.slice(0, 4), false);
  void strength;
}

export function drawPlayer(
  g: G,
  pose: TrajectorySample,
  time: number,
  scale = 1,
  alpha = 1,
): void {
  const cx = pose.x + PLAYER.w / 2;
  const feet = pose.y + PLAYER.h;
  const dir = pose.facing;
  const speed = Math.abs(pose.vx);
  const moving = pose.grounded && speed > 24;
  const phase = time * (7 + speed * 0.036);
  const bob = moving ? -Math.abs(Math.sin(phase)) * 1.6 : Math.sin(time * 2.1) * 0.6;
  const baseY = pose.y + bob;
  const lean = clamp(pose.vx / PLAYER.speed, -1, 1) * 2.2;
  const air = pose.grounded ? 0 : 2.6;
  const hx = cx + lean + dir * 1.2;
  const hy = baseY + 9.6;
  const pulse = 0.82 + 0.18 * Math.sin(time * 4.2);

  // Contact shadow.
  g.fillStyle(0x010507, (pose.grounded ? 0.42 : 0.18) * alpha).fillEllipse(cx, feet + 1.8, 34, 8.6);
  if (pose.grounded) {
    g.fillStyle(0x010507, 0.2 * alpha).fillEllipse(cx, feet + 2.2, 22, 4.6);
  }

  // Scarf behind.
  drawScarf(g, cx - dir * 2.5 + lean * 0.5, baseY + 16.4, dir, pose.grounded, moving, time, 1, COLORS.ember, 0xfff3d6, alpha);

  // Boots.
  const stride = moving ? Math.sin(phase) * 3.2 : 0;
  const boot = (bx: number, by: number, bw: number, bh: number): void => {
    g.fillStyle(0x08141a, alpha).fillRoundedRect(bx, by, bw, bh, 1.8);
    g.fillStyle(0x1f3d47, 0.75 * alpha).fillRoundedRect(bx + 0.8, by + 0.6, bw - 1.6, Math.min(1.8, bh * 0.4), 0.9);
    g.fillStyle(COLORS.ember, 0.72 * alpha).fillRect(bx + 1, by + bh - 1.5, bw - 2, 1);
  };
  if (pose.grounded) {
    boot(cx - 7.8 + stride, feet - 4.6, 7.4, 4.6);
    boot(cx + 0.4 - stride, feet - 4.6, 7.4, 4.6);
  } else {
    boot(cx - 7.2 + dir * 2.8, feet - 5.6, 7.4, 4.6);
    boot(cx + 0.5 - dir * 1.6, feet - 4.1, 7.4, 4.3);
  }

  // Cloak silhouette.
  const back = cx - dir * (9.8 + air) - lean * 0.25;
  const front = cx + dir * (10.4 + air * 0.7) - lean * 0.25;
  const hemY = baseY + 39 - air * 0.6;
  const coat: Pt[] = [
    { x: cx - 8.2 + lean, y: baseY + 14.5 },
    { x: cx + 8.2 + lean, y: baseY + 14.5 },
    { x: cx + 7.6 - lean * 0.2, y: baseY + 25 },
    { x: dir > 0 ? front : back, y: hemY },
    { x: cx - dir * 0.5, y: hemY + 0.9 },
    { x: dir > 0 ? back : front, y: hemY - 0.6 },
    { x: cx - 7.4 - lean * 0.2, y: baseY + 25 },
  ];
  g.fillStyle(0x10262f, alpha);
  g.fillPoints(coat, true);

  // Cloth shading: lit leading flank, shaded trailing flank.
  const litFlank: Pt[] = [
    { x: cx + dir * 1 + lean, y: baseY + 15 },
    { x: cx + dir * 8.1 + lean, y: baseY + 15 },
    { x: cx + dir * 7.5, y: baseY + 25 },
    { x: dir > 0 ? front : back, y: hemY },
    { x: cx + dir * 1.4, y: hemY + 0.2 },
    { x: cx + dir * 1.2, y: baseY + 26 },
  ];
  g.fillStyle(0x1e4450, 0.86 * alpha);
  g.fillPoints(litFlank, true);
  const shadowFlank: Pt[] = [
    { x: cx - dir * 8.2 + lean, y: baseY + 15 },
    { x: cx - dir * 2.2 + lean, y: baseY + 15 },
    { x: cx - dir * 1.8, y: hemY - 0.2 },
    { x: dir > 0 ? back : front, y: hemY - 0.6 },
    { x: cx - dir * 7.4, y: baseY + 25 },
  ];
  g.fillStyle(0x07151b, 0.72 * alpha);
  g.fillPoints(shadowFlank, true);
  // Fold crease.
  g.lineStyle(1, 0x061218, 0.6 * alpha).lineBetween(cx - dir * 2.2 + lean, baseY + 18, cx - dir * 3.2, hemY - 1.5);
  g.lineStyle(1, 0x3a6b78, 0.34 * alpha).lineBetween(cx + dir * 3.4 + lean, baseY + 17, cx + dir * 4, hemY - 2);

  // Inner lining highlight on the leading half.
  const lining: Pt[] = [
    { x: cx + dir * 1.4 + lean, y: baseY + 17 },
    { x: cx + dir * 7.2 + lean, y: baseY + 16.5 },
    { x: cx + dir * 6.8, y: baseY + 25.5 },
    { x: dir > 0 ? front - dir * 2 : front + 2, y: hemY - 1.4 },
    { x: cx + dir * 1.2, y: hemY - 0.6 },
  ];
  g.fillStyle(COLORS.ember, 0.24 * alpha);
  g.fillPoints(lining, true);

  // Embroidery seam and coat clasps.
  g.lineStyle(1.1, COLORS.ember, 0.6 * alpha).strokePoints(
    [
      { x: cx + dir * 0.4, y: baseY + 17 },
      { x: cx + dir * 1.2, y: baseY + 26 },
      { x: cx + dir * 1, y: hemY - 0.4 },
    ],
    false,
  );
  for (const cyy of [baseY + 20.5, baseY + 28]) {
    fillDiamond(g, cx + dir * 3.4, cyy, 1.3, 1.8, COLORS.emberBright, 0.7 * alpha);
  }

  // Hem trim and leading edge trim.
  const trimPts: Pt[] = [
    { x: dir > 0 ? back : front, y: hemY - 0.6 },
    { x: cx - dir * 0.5, y: hemY + 0.9 },
    { x: dir > 0 ? front : back, y: hemY },
    { x: cx + dir * 7.4 - lean * 0.15, y: baseY + 25.5 },
    { x: cx + dir * 7.9 + lean, y: baseY + 16 },
  ];
  g.lineStyle(2.4, COLORS.ember, 0.28 * alpha).strokePoints(trimPts, false);
  g.lineStyle(1.7, COLORS.ember, 0.95 * alpha).strokePoints(trimPts, false);
  g.lineStyle(0.8, 0xfff3d8, 0.62 * alpha).strokePoints(
    trimPts.map((p) => ({ x: p.x, y: p.y - 0.7 })),
    false,
  );

  // Leading sleeve / arm.
  const armSwing = moving ? Math.sin(phase) * 2.4 : 0;
  const ax = cx + dir * (5.8 + armSwing * 0.5) + lean;
  const ay = baseY + 21.5;
  g.fillStyle(0x16323c, alpha).fillEllipse(ax, ay, 7.4, 11.4);
  g.fillStyle(0x28505c, 0.7 * alpha).fillEllipse(ax + dir * 0.8, ay - 1.4, 3.2, 6.6);
  g.fillStyle(COLORS.ember, 0.85 * alpha).fillRoundedRect(ax + dir * 1.6 - 1.3, ay + 4.2, 2.6, 1.8, 0.8);

  // Chest lantern with halo.
  const lx = cx + lean * 0.7 - dir * 1.2;
  const ly = baseY + 23.6;
  g.fillStyle(COLORS.ember, 0.16 * alpha * pulse).fillCircle(lx, ly, 9.5);
  g.fillStyle(0x061218, 0.9 * alpha);
  diamond(g, lx, ly, 5.2, 6.4);
  g.fillPath();
  g.lineStyle(1.3, COLORS.ember, 0.78 * alpha);
  diamond(g, lx, ly, 5.2, 6.4);
  g.strokePath();
  g.fillStyle(0xfff1d2, 0.95 * alpha * pulse);
  diamond(g, lx, ly, 2.6, 3.4);
  g.fillPath();
  g.fillStyle(0xffffff, 0.92 * alpha * pulse).fillCircle(lx, ly, 1.1);

  // Hood rim, then luminous head with soft gradient.
  g.fillStyle(0x0a1a21, alpha);
  g.fillCircle(hx - dir * 0.9, hy - 0.4, 8.9);
  g.fillStyle(0x1c3f4a, 0.78 * alpha);
  g.beginPath();
  g.arc(hx - dir * 0.9, hy - 0.4, 8.5, Math.PI * 0.85, Math.PI * 1.55, false);
  g.strokePath();
  g.fillStyle(0xffd9a0, alpha);
  g.fillCircle(hx, hy, 6.9);
  g.fillStyle(0xffeccb, alpha);
  g.fillCircle(hx - dir * 0.4, hy - 0.6, 5.6);
  // Soft side shading.
  g.fillStyle(0xb77c42, 0.36 * alpha);
  g.fillCircle(hx - dir * 3, hy + 1.8, 4.2);
  // Face notch gives a facing read.
  g.fillStyle(0x51341a, 0.84 * alpha);
  g.fillEllipse(hx + dir * 3, hy + 0.1, 1.6, 3.4);
  // Bright crest highlight and specular.
  g.fillStyle(0xfffbf0, 0.92 * alpha);
  g.fillCircle(hx + dir * 1.5, hy - 3.3, 1.7);
  g.fillStyle(0xffffff, 0.8 * alpha).fillCircle(hx - dir * 1.6, hy - 4.4, 0.9);

  // Double halo with a travelling bead.
  g.lineStyle(3.6, 0xffe3a8, 0.14 * alpha).strokeEllipse(hx, hy - 4.4, 27, 9.2);
  g.lineStyle(1.4, 0xffe3a8, 0.62 * alpha).strokeEllipse(hx, hy - 4.4, 25, 8.2);
  g.lineStyle(0.8, 0xfff8e6, 0.5 * alpha).strokeEllipse(hx, hy - 4.4, 19, 6.2);
  const bead = time * 1.4;
  const bx = hx + Math.cos(bead) * 12.4;
  const by = hy - 4.4 + Math.sin(bead) * 4;
  g.fillStyle(0xfff4dd, 0.9 * alpha).fillCircle(bx, by, 1.35);
  fillDiamond(g, hx + dir * 10.8, hy - 4.8, 2.1, 2.9, 0xfff4dd, 0.86 * alpha);
  void scale;
}

export function drawEcho(
  g: G,
  pose: EchoPose,
  time: number,
  alphaMul = 1,
): void {
  const a = alphaMul;
  const cx = pose.x + PLAYER.w / 2;
  const feet = pose.y + PLAYER.h;
  const dir = pose.facing;
  const speed = Math.abs(pose.vx);
  const moving = pose.grounded && speed > 24;
  const phase = time * (6.4 + speed * 0.03) + pose.id * 0.7;
  const bob = moving ? -Math.abs(Math.sin(phase)) * 1.2 : Math.sin(time * 1.7 + pose.id) * 0.7;
  const baseY = pose.y + bob;
  const lean = clamp(pose.vx / PLAYER.speed, -1, 1) * 1.8;
  const air = pose.grounded ? 0 : 2.2;
  const hx = cx + lean + dir * 1.2;
  const hy = baseY + 9.6;
  const pulse = 0.72 + 0.28 * Math.sin(time * 2.7 + pose.id * 1.3);

  // Ghost light pool.
  g.fillStyle(COLORS.echo, (pose.finished ? 0.18 : 0.11) * a).fillEllipse(cx, feet + 2, pose.finished ? 44 : 34, 10.5);
  g.fillStyle(COLORS.echoBright, 0.12 * a).fillEllipse(cx, feet + 2, 20, 4.4);
  if (pose.finished) {
    const rr = 23 + Math.sin(time * 2 + pose.slot) * 2.4;
    g.lineStyle(1.6, COLORS.echo, 0.44 * a);
    g.strokeEllipse(cx, feet + 2, rr * 2.1, rr * 0.66);
    g.lineStyle(1, COLORS.echoBright, 0.28 * a);
    g.strokeEllipse(cx, feet + 2, rr * 2.9, rr * 0.9);
    // Rotating rune ticks around the sigil ring.
    for (let k = 0; k < 4; k++) {
      const ang = time * 0.5 + (k / 4) * TAU;
      const rx = cx + Math.cos(ang) * rr * 1.5;
      const ry = feet + 2 + Math.sin(ang) * rr * 0.5;
      fillDiamond(g, rx, ry, 1.7, 1.7, COLORS.echoBright, 0.55 * a);
    }
  }

  // Scarf.
  drawScarf(g, cx - dir * 2.5, baseY + 16.4, dir, pose.grounded, moving, time, 1, COLORS.echo, COLORS.echoBright, 0.82 * a);

  // Boots, etched in light.
  const stride = moving ? Math.sin(phase) * 2.6 : 0;
  for (const [bx, by, bw, bh] of (
    pose.grounded
      ? [
          [cx - 7.6 + stride, feet - 4.8, 7.2, 4.6],
          [cx + 0.4 - stride, feet - 4.8, 7.2, 4.6],
        ]
      : [
          [cx - 7.2 + dir * 2.6, feet - 5.6, 7.2, 4.6],
          [cx + 0.5 - dir * 1.5, feet - 4.2, 7.2, 4.4],
        ]
  ) as Array<[number, number, number, number]>) {
    g.fillStyle(COLORS.echo, 0.12 * a).fillRoundedRect(bx, by, bw, bh, 1.7);
    g.lineStyle(1.4, COLORS.echo, 0.68 * a).strokeRoundedRect(bx, by, bw, bh, 1.7);
    g.fillStyle(COLORS.echoBright, 0.7 * a).fillRect(bx + 1.2, by + bh - 1.4, bw - 2.4, 0.9);
  }

  // Spectral coat.
  const back = cx - dir * (9.8 + air) - lean * 0.25;
  const front = cx + dir * (10.4 + air * 0.7) - lean * 0.25;
  const hemY = baseY + 39 - air * 0.6;
  const coat: Pt[] = [
    { x: cx - 8.2 + lean, y: baseY + 14.5 },
    { x: cx + 8.2 + lean, y: baseY + 14.5 },
    { x: cx + 7.6 - lean * 0.2, y: baseY + 25 },
    { x: dir > 0 ? front : back, y: hemY },
    { x: cx - dir * 0.5, y: hemY + 0.9 },
    { x: dir > 0 ? back : front, y: hemY - 0.6 },
    { x: cx - 7.4 - lean * 0.2, y: baseY + 25 },
  ];
  g.fillStyle(COLORS.echo, 0.1 * a);
  g.fillPoints(coat, true);
  // Inner spectral body glow.
  const inner: Pt[] = [
    { x: cx - 3.4 + lean, y: baseY + 17 },
    { x: cx + 3.4 + lean, y: baseY + 17 },
    { x: cx + 2.6, y: hemY - 4 },
    { x: cx - 2.6, y: hemY - 4 },
  ];
  g.fillStyle(COLORS.echoBright, 0.1 * a).fillPoints(inner, true);
  g.lineStyle(4, COLORS.echo, 0.14 * a).strokePoints(coat, true);
  g.lineStyle(1.6, COLORS.echo, 0.76 * a).strokePoints(coat, true);
  // Etched hem.
  g.lineStyle(2.2, COLORS.echoBright, 0.3 * a).strokePoints(
    [
      { x: dir > 0 ? back : front, y: hemY - 0.6 },
      { x: cx - dir * 0.5, y: hemY + 0.9 },
      { x: dir > 0 ? front : back, y: hemY },
    ],
    false,
  );
  g.lineStyle(1.2, COLORS.echoBright, 0.85 * a).strokePoints(
    [
      { x: dir > 0 ? back : front, y: hemY - 0.6 },
      { x: cx - dir * 0.5, y: hemY + 0.9 },
      { x: dir > 0 ? front : back, y: hemY },
    ],
    false,
  );
  g.lineStyle(1, COLORS.echo, 0.55 * a).lineBetween(cx + dir * 0.6, baseY + 16.5, cx + dir * 1, hemY - 1);
  // Clasp diamonds.
  for (const cyy of [baseY + 20.5, baseY + 28]) {
    fillDiamond(g, cx + dir * 3.2, cyy, 1.2, 1.7, COLORS.echoBright, 0.72 * a);
  }
  // Rising scan shimmer inside the coat.
  const scan = baseY + 18 + ((time * 17 + pose.id * 9) % 19);
  g.fillStyle(COLORS.echoBright, 0.2 * a).fillRect(cx - 3.6, scan, 7.2, 1.1);
  g.fillStyle(COLORS.echo, 0.35 * a).fillRect(cx - 5.4, scan + 2.4, 10.8, 0.7);

  // Heart prism.
  const lx = cx + lean * 0.7 - dir * 1.2;
  const ly = baseY + 23.6;
  g.fillStyle(COLORS.echoBright, 0.14 * a * pulse).fillCircle(lx, ly, 9);
  g.lineStyle(1.5, COLORS.echoBright, 0.8 * a);
  diamond(g, lx, ly, 5, 6.2);
  g.strokePath();
  g.fillStyle(COLORS.echoBright, 0.82 * a * pulse);
  diamond(g, lx, ly, 2.4, 3.2);
  g.fillPath();
  g.fillStyle(0xffffff, 0.85 * a * pulse).fillCircle(lx, ly, 0.9);

  // Leading arm suggestion.
  g.lineStyle(1.4, COLORS.echo, 0.56 * a);
  g.lineBetween(cx + dir * 6 + lean, baseY + 18.6, cx + dir * 8.4 + lean, baseY + 22.4);

  // Head: hollow, bright outline, soft core.
  g.fillStyle(0x05141a, 0.72 * a).fillCircle(hx, hy, 7.6);
  g.fillStyle(COLORS.echoBright, 0.16 * a).fillCircle(hx, hy, 6.8);
  g.fillStyle(COLORS.echoBright, 0.3 * a * pulse).fillCircle(hx - dir * 0.6, hy - 0.4, 4.4);
  g.lineStyle(4.4, COLORS.echo, 0.16 * a).strokeCircle(hx, hy, 7.2);
  g.lineStyle(1.7, COLORS.echoBright, 0.88 * a).strokeCircle(hx, hy, 6.9);
  g.lineStyle(1, COLORS.echo, 0.5 * a).strokeCircle(hx, hy, 9.4);
  // Facing notch.
  g.fillStyle(COLORS.echoBright, 0.9 * a).fillEllipse(hx + dir * 3, hy + 0.1, 1.5, 3);
  g.fillStyle(0xffffff, 0.85 * a).fillCircle(hx + dir * 1.4, hy - 3.4, 1.1);

  // Broken halo with orbital bead.
  g.lineStyle(3.4, COLORS.echo, 0.16 * a).strokeEllipse(hx, hy - 4.4, 27.4, 8.8);
  g.lineStyle(1.4, COLORS.echoBright, 0.64 * a);
  g.beginPath();
  g.arc(hx, hy - 4.4, 12.8, Math.PI * 0.12, Math.PI * 0.94, false);
  g.strokePath();
  g.beginPath();
  g.arc(hx, hy - 4.4, 12.8, Math.PI * 1.14, Math.PI * 1.92, false);
  g.strokePath();
  const bead = time * 1.25 + pose.id;
  g.fillStyle(COLORS.echoBright, 0.85 * a).fillCircle(hx + Math.cos(bead) * 12.8, hy - 4.4 + Math.sin(bead) * 4.4, 1.25);

  // Finished echoes keep a steady sigil above them.
  if (pose.finished) {
    const sy = baseY - 10 + Math.sin(time * 2.1 + pose.slot) * 1.6;
    g.fillStyle(COLORS.echoBright, 0.16 * a).fillCircle(hx, sy, 12);
    fillDiamond(g, hx, sy, 3.2, 4.8, COLORS.echoBright, 0.94 * a);
    fillDiamond(g, hx, sy, 1.2, 1.9, 0xffffff, 0.9 * a);
    g.lineStyle(1.2, COLORS.echo, 0.55 * a).strokeCircle(hx, sy, 8);
    for (let k = 0; k < 4; k++) {
      const ang = -time * 0.7 + (k / 4) * TAU;
      const rx = hx + Math.cos(ang) * 8;
      const ry = sy + Math.sin(ang) * 8;
      g.fillStyle(COLORS.echoBright, 0.7 * a).fillCircle(rx, ry, 1);
    }
    const gl = 0.5 + 0.5 * Math.sin(time * 2.6 + pose.slot * 1.8);
    glint(g, hx, sy, 6 + gl * 2.6, 0xd9fffa, (0.25 + gl * 0.4) * a);
  }
}

// Re-exported for scene's ripple effects.
export { diamond as traceDiamond };
