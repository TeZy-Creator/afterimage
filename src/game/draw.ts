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

function diamond(g: G, cx: number, cy: number, rx: number, ry: number): void {
  g.beginPath();
  g.moveTo(cx, cy - ry);
  g.lineTo(cx + rx, cy);
  g.lineTo(cx, cy + ry);
  g.lineTo(cx - rx, cy);
  g.closePath();
}

// ------------------------------------------------------------------- stage

export function drawSolid(g: G, r: Rect, theme: ThemeStyle): void {
  const ledge = r.h <= 30;
  g.fillStyle(theme.slabBase, 1).fillRect(r.x, r.y, r.w, r.h);
  g.fillStyle(theme.slabMid, 1).fillRect(r.x, r.y, r.w, ledge ? Math.min(7, r.h) : 15);
  if (!ledge) {
    g.fillStyle(theme.slabLip, 0.6).fillRect(r.x, r.y + 15, r.w, Math.min(26, r.h * 0.36));
    g.fillStyle(0x000000, 0.2).fillRect(r.x, r.y + Math.min(52, r.h * 0.55), r.w, Math.max(0, r.h - 52));
  } else {
    g.fillStyle(theme.slabLip, 0.9).fillRect(r.x + 1, r.y + r.h - 4, r.w - 2, 4);
  }
  // bright rim
  g.fillStyle(theme.slabRim, ledge ? 0.62 : 0.5).fillRect(r.x, r.y, r.w, 1.5);
  g.fillStyle(0xffffff, 0.11).fillRect(r.x, r.y, r.w, 1);
  g.fillStyle(theme.slabLine, 0.62).fillRect(r.x, r.y + (ledge ? 5 : 8), r.w, 1);
  g.fillStyle(theme.slabLine, 0.3).fillRect(r.x, r.y + r.h - 2, r.w, 1.5);

  if (ledge) {
    g.fillStyle(theme.slabRim, 0.22).fillRect(r.x, r.y, 2, r.h);
    g.fillStyle(theme.slabRim, 0.22).fillRect(r.x + r.w - 2, r.y, 2, r.h);
    // tiny bolts at the ends of floating ledges
    g.fillStyle(theme.slabRim, 0.4);
    g.fillCircle(r.x + 8, r.y + 9, 1.4);
    g.fillCircle(r.x + r.w - 8, r.y + 9, 1.4);
  }

  if (r.w >= 86) {
    const seam = r.w > 500 ? 128 : 76;
    for (let sx = r.x + seam - 22; sx < r.x + r.w - 18; sx += seam) {
      g.fillStyle(theme.slabLine, 0.34).fillRect(Math.round(sx), r.y + (ledge ? 6 : 11), 1, r.h - (ledge ? 8 : 13));
    }
  }

  if (!ledge && r.h >= 60) {
    g.lineStyle(1.2, theme.slabLine, 0.42);
    for (let sx = r.x + 36; sx + 54 < r.x + r.w; sx += 190) {
      const sy = r.y + 36;
      if (sy + 28 > r.y + r.h) continue;
      g.beginPath();
      g.moveTo(sx, sy + 26);
      g.lineTo(sx, sy + 14);
      g.arc(sx + 14, sy + 14, 14, Math.PI, TAU, false);
      g.lineTo(sx + 28, sy + 26);
      g.strokePath();
      g.fillStyle(theme.slabRim, 0.32);
      diamond(g, sx + 14, sy + 4, 2.2, 3.2);
      g.fillPath();
      g.fillStyle(theme.slabLine, 0.38);
      g.fillCircle(sx - 22, sy + 16, 1.6);
      g.fillCircle(sx + 50, sy + 16, 1.6);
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
  // Soft under-shadow.
  g.fillStyle(0x000000, 0.34).fillRoundedRect(x + 3, y + h - 1, w - 6, 6, 3);
  // Body.
  g.fillStyle(theme.slabBase, 1).fillRoundedRect(x, y, w, h, Math.min(7, h / 2 + 1));
  g.fillStyle(theme.slabLip, 1).fillRoundedRect(x + 1, y + 1, w - 2, Math.max(4, h * 0.42), 3);
  g.fillStyle(theme.slabLine, 0.6).fillRect(x + 5, y + Math.max(4, h * 0.44), w - 10, 1);

  const rimAlpha = plat.def.kind === 'osc' ? 0.72 : powered ? 0.95 : 0.55;
  const pulse = 0.78 + 0.22 * Math.sin(time * 3 + plat.index * 1.4);
  g.fillStyle(color, rimAlpha).fillRect(x + 4, y, w - 8, 2);
  g.fillStyle(0xffffff, plat.def.kind === 'channel' && powered ? 0.4 * pulse : 0.16).fillRect(x + 12, y, w - 24, 1);

  // End caps.
  for (const ex of [x, x + w - 15]) {
    g.fillStyle(theme.slabBase, 0.96).fillRoundedRect(ex, y - 2, 15, h + 4, 4);
    g.lineStyle(1.2, color, plat.def.kind === 'osc' ? 0.6 : powered ? 0.85 : 0.45);
    g.strokeRoundedRect(ex, y - 2, 15, h + 4, 4);
    g.fillStyle(color, 0.8).fillCircle(ex + 7.5, y + h / 2, 1.8);
  }

  if (plat.def.kind === 'channel') {
    // Luminous conduit running through the bridge deck.
    g.fillStyle(color, 0.3 + (powered ? 0.45 * pulse : 0)).fillRect(x + 18, y + h - 6, w - 36, 2.5);
    g.fillStyle(0xffffff, powered ? 0.45 * pulse : 0.1).fillRect(x + 24, y + h - 5.5, w - 48, 1);
    for (let sx = x + 26; sx < x + w - 26; sx += 26) {
      g.fillStyle(color, powered ? 0.85 : 0.36);
      diamond(g, sx, y + h / 2 + 0.5, 3.6, 2.2);
      g.fillPath();
    }
  } else {
    // Clockwork ticks along an oscillating slab.
    for (let sx = x + 24; sx < x + w - 22; sx += 20) {
      const lit = Math.sin(time * 2.4 + sx * 0.09) > 0.1;
      g.fillStyle(color, lit ? 0.75 : 0.3).fillRect(sx, y + 6, 1.6, h - 9);
    }
    g.fillStyle(color, 0.55).fillRect(x + 20, y + h - 3, w - 40, 1.5);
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
  const dash = 10;
  const gap = 12;
  const offset = (time * 16) % (dash + gap);
  g.lineStyle(1, color, 0.22);
  for (let d = -offset; d < len; d += dash + gap) {
    const a = clamp(d / len, 0, 1);
    const b = clamp((d + dash) / len, 0, 1);
    g.lineBetween(x0 + dx * a, y0 + dy * a, x0 + dx * b, y0 + dy * b);
  }
  g.fillStyle(color, 0.4);
  diamond(g, x0, y0, 3.2, 3.2);
  g.fillPath();
  diamond(g, x1, y1, 3.2, 3.2);
  g.fillPath();
}

export function drawPlate(g: G, plate: PlateState, color: number, time: number): void {
  const cx = plate.x + plate.w / 2;
  const press = plate.active ? 3.2 : 0;
  const top = plate.y + 4 + press;
  // Recess shadow.
  g.fillStyle(0x010507, 0.55).fillEllipse(cx, plate.y + 18, plate.w + 10, 9);
  // Housing.
  g.fillStyle(0x08141a, 1).fillRoundedRect(plate.x + 2, top, plate.w - 4, 13, 5.5);
  g.lineStyle(1.4, color, plate.active ? 0.95 : 0.5).strokeRoundedRect(plate.x + 2, top, plate.w - 4, 13, 5.5);
  g.fillStyle(0x10242c, 0.9).fillRoundedRect(plate.x + 6, top + 2, plate.w - 12, 4, 2);
  // Channel slot.
  const pulse = 0.75 + 0.25 * Math.sin(time * 4 + plate.index);
  g.fillStyle(color, plate.active ? 0.98 : 0.34).fillRoundedRect(plate.x + 13, top + 5.5, plate.w - 26, 4, 2);
  if (plate.active) {
    g.fillStyle(0xffffff, 0.72 * pulse).fillRoundedRect(plate.x + 18, top + 6.5, plate.w - 36, 1.6, 0.8);
  }
  g.fillStyle(color, plate.active ? 0.9 : 0.45);
  g.fillCircle(plate.x + 8, top + 6.5, 1.5);
  g.fillCircle(plate.x + plate.w - 8, top + 6.5, 1.5);
}

export function drawRelay(g: G, relay: RelayState, color: number, time: number): void {
  const cx = relay.x + relay.w / 2;
  const baseY = relay.y + relay.h;
  const cy = relay.y + 18;
  const on = relay.on;
  const pulse = 0.7 + 0.3 * Math.sin(time * 3.6 + relay.index);
  // Plinth.
  g.fillStyle(0x061217, 0.95).fillRoundedRect(cx - 14, baseY - 8, 28, 8, 2.5);
  g.lineStyle(1.2, color, on ? 0.8 : 0.3).strokeRoundedRect(cx - 14, baseY - 8, 28, 8, 2.5);
  // Stem.
  g.fillStyle(0x0a1a20, 1).fillRect(cx - 2.2, cy + 9, 4.4, baseY - cy - 15);
  g.lineStyle(1.1, color, on ? 0.9 : 0.32).lineBetween(cx - 2.2, cy + 10, cx - 2.2, baseY - 8);
  g.fillStyle(0x0a1a20, 1).fillRect(cx - 8, baseY - 16, 16, 4);
  // Tuning arcs.
  g.lineStyle(1.3, color, on ? 0.55 : 0.2);
  g.beginPath();
  g.arc(cx, cy, 16, Math.PI * 1.12, Math.PI * 1.48, false);
  g.strokePath();
  g.beginPath();
  g.arc(cx, cy, 16, Math.PI * 1.52, Math.PI * 1.88, false);
  g.strokePath();
  // Crystal.
  diamond(g, cx, cy, 9, 12);
  g.fillStyle(on ? color : 0x0c2028, on ? 0.92 : 0.95);
  g.fillPath();
  g.lineStyle(1.5, on ? 0xfff4df : color, on ? 0.95 : 0.45);
  diamond(g, cx, cy, 9, 12);
  g.strokePath();
  diamond(g, cx, cy, 4.2, 6.4);
  g.fillStyle(on ? 0xffffff : color, on ? 0.82 * pulse : 0.34);
  g.fillPath();
}

export function drawGate(g: G, gate: GateState, color: number, time: number): void {
  const { x, y, w } = gate;
  const cx = x + w / 2;
  const floorY = y + gate.h;
  const visH = Math.max(0, (1 - gate.open) * gate.h);
  const targetOn = gate.target;
  const pulse = 0.6 + 0.4 * Math.sin(time * 3 + gate.index * 1.3);

  // Lintel emitter.
  g.fillStyle(0x061116, 0.97).fillRoundedRect(x - 9, y - 15, w + 18, 15, 4);
  g.lineStyle(1.2, color, targetOn ? 0.8 : 0.45).strokeRoundedRect(x - 9, y - 15, w + 18, 15, 4);
  g.fillStyle(color, targetOn ? 0.95 : 0.5);
  diamond(g, cx, y - 7.5, 5, 5);
  g.fillPath();
  g.fillStyle(0xffffff, targetOn ? 0.75 * pulse : 0.16);
  g.fillCircle(cx, y - 7.5, 1.5);
  g.fillStyle(color, 0.35);
  g.fillCircle(x - 3, y - 7.5, 1.3);
  g.fillCircle(x + w + 3, y - 7.5, 1.3);

  // Threshold socket.
  g.fillStyle(0x061116, 0.96).fillRoundedRect(x - 7, floorY - 4, w + 14, 7, 3);
  g.fillStyle(color, targetOn ? 0.75 : 0.4).fillRect(x - 2, floorY + 2, w + 4, 2);

  if (visH > 1.5) {
    const bottom = y + visH;
    // Energy body.
    g.fillStyle(color, 0.055 + 0.025 * pulse).fillRect(x, y, w, visH);
    g.fillStyle(color, 0.095).fillRect(x + w * 0.32, y, w * 0.36, visH);
    g.fillStyle(color, 0.5).fillRect(x, y, 1.6, visH);
    g.fillStyle(color, 0.5).fillRect(x + w - 1.6, y, 1.6, visH);

    // Cross-lacing.
    const gap = 25;
    for (let ry = y + 12; ry < bottom - 4; ry += gap) {
      const a = 0.26 + 0.14 * Math.sin(ry * 0.07 + time * 2.4 + gate.index);
      g.fillStyle(color, a).fillRect(x + 2, ry, w - 4, 1.2);
      g.fillStyle(0xffffff, a * 0.35).fillRect(x + w * 0.3, ry, w * 0.4, 1);
    }
    // Living filaments.
    g.lineStyle(1.2, color, 0.48);
    for (let k = 0; k < 4; k++) {
      const bx = x + w * (0.18 + k * 0.21);
      g.beginPath();
      g.moveTo(bx, y + 2);
      const steps = Math.max(2, Math.floor(visH / 11));
      for (let s = 1; s <= steps; s++) {
        const yy = Math.min(bottom, y + 2 + (visH - 2) * (s / steps));
        const wob = Math.sin(yy * 0.085 + time * (2.4 + k * 0.25) + k * 1.9 + gate.index * 2.1) * 2.4;
        g.lineTo(clamp(bx + wob, x + 1.5, x + w - 1.5), yy);
      }
      g.strokePath();
    }
    // Leading edge.
    g.fillStyle(color, 0.85).fillRect(x + 1, bottom - 2.5, w - 2, 2.5);
    g.fillStyle(0xffffff, 0.45 * pulse).fillRect(x + 5, bottom - 1.8, w - 10, 1);
  }

  // Trailing sparks along the emitter while opening or closing.
  if (gate.open > 0.02 && gate.open < 0.98) {
    g.fillStyle(color, 0.55);
    const yy = floorY - gate.open * gate.h;
    g.fillCircle(x + 3, yy, 1.4);
    g.fillCircle(x + w - 3, yy - 6, 1.1);
  }
}

export function drawHazard(g: G, rect: Rect, time: number, seed: number): void {
  const baseY = rect.y + rect.h;
  // Trench.
  g.fillStyle(0x1c0907, 0.85).fillRect(rect.x, baseY - 3, rect.w, 4);
  g.fillStyle(COLORS.hazard, 0.4).fillRect(rect.x, baseY - 3.5, rect.w, 1.2);
  const spacing = 11;
  let i = 0;
  for (let sx = rect.x + 5; sx < rect.x + rect.w - 1; sx += spacing, i++) {
    const rnd = Math.abs(Math.sin(i * 2.17 + seed * 3.1));
    const hh = rect.h * (0.56 + 0.34 * rnd + 0.07 * Math.sin(time * 2.1 + i * 0.9 + seed));
    const top = baseY - Math.min(rect.h, hh);
    const half = 4.6 + (i % 3) * 0.9;
    // Facets.
    g.fillStyle(0x7c2e22, 0.9).fillTriangle(sx - half, baseY - 2, sx, top, sx - 1, baseY - 2);
    g.fillStyle(COLORS.hazard, 0.95).fillTriangle(sx - 1, baseY - 2, sx, top, sx + half, baseY - 2);
    g.fillStyle(COLORS.hazardBright, 0.7).fillTriangle(sx - 1.2, top + hh * 0.42, sx, top, sx + 1.8, top + hh * 0.34);
    g.fillStyle(0xffffff, 0.45).fillTriangle(sx - 0.6, top + hh * 0.16, sx, top, sx + 0.7, top + hh * 0.12);
    g.lineStyle(0.8, COLORS.hazardBright, 0.28).lineBetween(sx, top, sx + half, baseY - 2);
  }
}

export function drawCrate(g: G, c: CrateState, time: number): void {
  const { x, y, w, h } = c;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const pulse = 0.72 + 0.28 * Math.sin(time * 3.2 + c.index * 2.1);
  g.fillStyle(0x010507, 0.5).fillEllipse(cx, y + h + 1, w + 2, 9);
  // Body.
  g.fillStyle(0x112127, 1).fillRoundedRect(x, y, w, h, 6);
  g.fillStyle(0x1c333b, 1).fillRoundedRect(x + 2, y + 2, w - 4, 15, 4);
  g.fillStyle(0x0a171c, 1).fillRoundedRect(x + 4, y + 18, w - 8, h - 22, 3);
  g.lineStyle(1.7, 0xd9a660, 0.86).strokeRoundedRect(x + 0.8, y + 0.8, w - 1.6, h - 1.6, 6);
  g.lineStyle(1, 0xf4b860, 0.3).strokeRoundedRect(x + 5.5, y + 5.5, w - 11, h - 11, 3);
  // Corner rivets.
  g.fillStyle(0xf0c078, 0.8);
  for (const [ox, oy] of [
    [7, 7],
    [w - 7, 7],
    [7, h - 7],
    [w - 7, h - 7],
  ]) {
    g.fillCircle(x + ox, y + oy, 1.7);
  }
  // Carved handles top and bottom.
  g.lineStyle(2, 0xd9a660, 0.6);
  g.lineBetween(x + 14, y + 5, x + w - 14, y + 5);
  // Reliquary window.
  diamond(g, cx, cy + 1, 13, 14);
  g.fillStyle(0x071317, 1).fillPath();
  g.lineStyle(1.4, 0xd9a660, 0.9);
  diamond(g, cx, cy + 1, 13, 14);
  g.strokePath();
  diamond(g, cx, cy + 1, 7.2, 8.4);
  g.fillStyle(COLORS.ember, 0.72 + 0.24 * pulse).fillPath();
  diamond(g, cx, cy + 1, 3.2, 4);
  g.fillStyle(0xfff2d6, 0.85 * pulse).fillPath();
}

export function drawExit(g: G, exit: { x: number; y: number }, time: number, boost: number): void {
  const cx = exit.x;
  const baseY = exit.y;
  const cy = baseY - 36;
  const pulse = 0.72 + 0.28 * Math.sin(time * 2.4);
  const bright = 0.55 + boost * 0.45;

  // Threshold.
  g.fillStyle(0x061116, 0.9).fillRoundedRect(cx - 36, baseY - 5, 72, 6, 3);
  g.fillStyle(COLORS.emberBright, 0.65 + boost * 0.3).fillRect(cx - 26, baseY - 1.8, 52, 2.4);

  // Inner veil of light.
  g.fillStyle(0xffe2a6, 0.11 + boost * 0.14 + 0.03 * pulse);
  g.beginPath();
  g.moveTo(cx - 21, baseY - 3);
  g.lineTo(cx - 21, cy - 10);
  g.arc(cx, cy - 10, 21, Math.PI, TAU, false);
  g.lineTo(cx + 21, baseY - 3);
  g.closePath();
  g.fillPath();
  g.fillStyle(0xfff4dd, 0.15 + boost * 0.2 + 0.05 * pulse).fillEllipse(cx, cy + 3, 24, 58);

  // Pillars.
  for (const sx of [cx - 30, cx + 30]) {
    g.lineStyle(1.6, COLORS.ember, 0.58 + boost * 0.3).lineBetween(sx, baseY, sx, cy - 10);
    g.fillStyle(0x071318, 1).fillRect(sx - 3, baseY - 8, 6, 8);
    g.fillStyle(COLORS.ember, 0.55 + boost * 0.3).fillCircle(sx, baseY - 8, 1.8);
  }
  // Arch.
  g.lineStyle(1.7, COLORS.ember, 0.62 + boost * 0.25);
  g.beginPath();
  g.moveTo(cx - 30, cy - 10);
  g.arc(cx, cy - 10, 30, Math.PI, TAU, false);
  g.strokePath();
  g.lineStyle(1, 0xfff0d2, 0.34 + boost * 0.3);
  g.beginPath();
  g.moveTo(cx - 25, cy - 10);
  g.arc(cx, cy - 10, 25, Math.PI, TAU, false);
  g.strokePath();

  // Keystone diamond.
  diamond(g, cx, cy - 42, 4.6, 6);
  g.fillStyle(COLORS.emberBright, 0.85 + boost * 0.15);
  g.fillPath();

  // Orbiting astrolabe ring.
  g.save();
  g.translateCanvas(cx, cy + 2);
  g.rotateCanvas(-0.26 + Math.sin(time * 0.4) * 0.1);
  g.lineStyle(1.2, COLORS.ember, 0.42 + boost * 0.3);
  g.strokeEllipse(0, 0, 78, 24);
  g.restore();
  // Travelling light on the ring.
  const a = time * 0.9;
  const ox = Math.cos(a) * 38;
  const oy = Math.sin(a) * 11;
  g.fillStyle(0xfff4dd, 0.88);
  g.fillCircle(cx + ox, cy + 2 + oy, 1.8);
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
  const flap = grounded ? (moving ? 1 : 0.34) : 1.15;
  const back = -dir;
  const wave = Math.sin(time * 7.2) * 2.6;
  const pts: Pt[] = [
    { x: cx, y: sy },
    { x: cx + back * (9 + flap * 3), y: sy + 1.6 + Math.sin(time * 6.2) * 1.7 * flap },
    { x: cx + back * (18 + flap * 4), y: sy + 4.5 - flap * 2.4 + wave },
    { x: cx + back * (27 + flap * 3), y: sy + 5.5 + flap * 2.4 + wave * 1.7 },
  ];
  g.lineStyle(4.2, color, 0.86 * alpha);
  g.strokePoints(pts, false);
  const hiPts: Pt[] = pts.map((p, i) => ({ x: p.x + back * i * 1.2, y: p.y - 1.1 }));
  g.lineStyle(1.5, hi, 0.78 * alpha);
  g.strokePoints(hiPts, false);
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
  const bob = moving ? -Math.abs(Math.sin(phase)) * 1.5 : Math.sin(time * 2.1) * 0.55;
  const baseY = pose.y + bob;
  const lean = clamp(pose.vx / PLAYER.speed, -1, 1) * 2.1;
  const air = pose.grounded ? 0 : 2.4;
  const hx = cx + lean + dir * 1.2;
  const hy = baseY + 9.6;

  // Light pool / shadow beneath the feet (drawn even while airborne, softer).
  g.fillStyle(0x010507, pose.grounded ? 0.36 : 0.16).fillEllipse(cx, feet + 1.5, 32, 8);

  // Scarf behind.
  drawScarf(g, cx - dir * 2.5 + lean * 0.5, baseY + 16.4, dir, pose.grounded, moving, time, 1, COLORS.ember, 0xfff0d0, alpha);

  // Boots.
  const stride = moving ? Math.sin(phase) * 3 : 0;
  g.fillStyle(0x0a181e, alpha);
  if (pose.grounded) {
    g.fillRoundedRect(cx - 7.5 + stride, feet - 4.5, 7, 4.5, 1.6);
    g.fillRoundedRect(cx + 0.5 - stride, feet - 4.5, 7, 4.5, 1.6);
  } else {
    g.fillRoundedRect(cx - 7 + dir * 2.5, feet - 5.5, 7, 4.5, 1.6);
    g.fillRoundedRect(cx + 0.5 - dir * 1.5, feet - 4, 7, 4.2, 1.6);
  }
  g.fillStyle(COLORS.ember, 0.65 * alpha);
  g.fillRect(cx - 7.5 + stride + 1, feet - 1.4, 5, 1);
  g.fillRect(cx + 0.5 - stride + 1, feet - 1.4, 5, 1);

  // Cloak silhouette.
  const back = cx - dir * (9.6 + air) - lean * 0.25;
  const front = cx + dir * (10.2 + air * 0.7) - lean * 0.25;
  const hemY = baseY + 39 - air * 0.6;
  const coat: Pt[] = [
    { x: cx - 8 + lean, y: baseY + 14.5 },
    { x: cx + 8 + lean, y: baseY + 14.5 },
    { x: cx + 7.6 - lean * 0.2, y: baseY + 25 },
    { x: dir > 0 ? front : back, y: hemY },
    { x: cx - dir * 0.5, y: hemY + 0.8 },
    { x: dir > 0 ? back : front, y: hemY - 0.6 },
    { x: cx - 7.4 - lean * 0.2, y: baseY + 25 },
  ];
  g.fillStyle(0x122b34, alpha);
  g.fillPoints(coat, true);
  // Inner lining highlight on the leading half.
  const lining: Pt[] = [
    { x: cx + dir * 1.2 + lean, y: baseY + 17 },
    { x: cx + 7.2 + lean, y: baseY + 16.5 },
    { x: cx + dir * 7, y: baseY + 25.5 },
    { x: dir > 0 ? front - dir * 2 : front + 2, y: hemY - 1.2 },
    { x: cx + dir * 1, y: hemY - 0.4 },
  ];
  g.fillStyle(COLORS.ember, 0.2 * alpha);
  g.fillPoints(lining, true);
  // Embroidery seam.
  g.lineStyle(1.1, COLORS.ember, 0.55 * alpha);
  g.strokePoints(
    [
      { x: cx + dir * 0.4, y: baseY + 17 },
      { x: cx + dir * 1.2, y: baseY + 26 },
      { x: cx + dir * 1, y: hemY - 0.4 },
    ],
    false,
  );
  // Trim along the hem and leading edge.
  const trimPts: Pt[] = [
    { x: dir > 0 ? back : front, y: hemY - 0.6 },
    { x: cx - dir * 0.5, y: hemY + 0.8 },
    { x: dir > 0 ? front : back, y: hemY },
    { x: cx + dir * 7.4 - lean * 0.15, y: baseY + 25.5 },
    { x: cx + dir * 7.8 + lean, y: baseY + 16 },
  ];
  g.lineStyle(1.7, COLORS.ember, 0.9 * alpha);
  g.strokePoints(trimPts, false);

  // Chest lantern.
  const lx = cx + lean * 0.7 + dir * 1.2;
  const ly = baseY + 23;
  const pulse = 0.82 + 0.18 * Math.sin(time * 4.2);
  g.lineStyle(1.2, COLORS.ember, 0.62 * alpha);
  diamond(g, lx, ly, 4.6, 5.6);
  g.strokePath();
  g.fillStyle(0xfff1d2, 0.95 * alpha * pulse);
  diamond(g, lx, ly, 2.2, 2.9);
  g.fillPath();

  // Hood rim then luminous head.
  g.fillStyle(0x0d2129, alpha);
  g.fillCircle(hx - dir * 0.9, hy - 0.4, 8.4);
  g.fillStyle(0xffe7ba, alpha);
  g.fillCircle(hx, hy, 6.7);
  // Soft side shading.
  g.fillStyle(0xb77c42, 0.34 * alpha);
  g.fillCircle(hx - dir * 2.8, hy + 1.6, 4.4);
  // Face notch gives a facing read.
  g.fillStyle(0x51341a, 0.78 * alpha);
  g.fillEllipse(hx + dir * 2.9, hy + 0.1, 1.5, 3.2);
  // Bright crest highlight.
  g.fillStyle(0xfff8e9, 0.85 * alpha);
  g.fillCircle(hx + dir * 1.4, hy - 3.2, 1.5);

  // Halo.
  g.lineStyle(1.3, 0xffe3a8, 0.48 * alpha);
  g.strokeEllipse(hx, hy - 4.2, 24, 7.6);
  g.fillStyle(0xfff4dd, 0.8 * alpha);
  diamond(g, hx + 10.8, hy - 4.8, 2, 2.8);
  g.fillPath();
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
  g.fillStyle(COLORS.echo, (pose.finished ? 0.16 : 0.1) * a).fillEllipse(cx, feet + 2, pose.finished ? 42 : 32, 10);
  if (pose.finished) {
    const rr = 22 + Math.sin(time * 2 + pose.slot) * 2.4;
    g.lineStyle(1.4, COLORS.echo, 0.4 * a);
    g.strokeEllipse(cx, feet + 2, rr * 2.1, rr * 0.66);
    g.lineStyle(1, COLORS.echoBright, 0.22 * a);
    g.strokeEllipse(cx, feet + 2, rr * 2.9, rr * 0.9);
  }

  // Scarf.
  drawScarf(g, cx - dir * 2.5, baseY + 16.4, dir, pose.grounded, moving, time, 1, COLORS.echo, COLORS.echoBright, 0.8 * a);

  // Boots, etched in light.
  const stride = moving ? Math.sin(phase) * 2.6 : 0;
  g.lineStyle(1.4, COLORS.echo, 0.6 * a);
  if (pose.grounded) {
    g.strokeRoundedRect(cx - 7.5 + stride, feet - 4.8, 7, 4.6, 1.6);
    g.strokeRoundedRect(cx + 0.5 - stride, feet - 4.8, 7, 4.6, 1.6);
  } else {
    g.strokeRoundedRect(cx - 7 + dir * 2.5, feet - 5.5, 7, 4.6, 1.6);
    g.strokeRoundedRect(cx + 0.5 - dir * 1.5, feet - 4.2, 7, 4.4, 1.6);
  }

  // Spectral coat: translucent fill and drawn outline.
  const back = cx - dir * (9.6 + air) - lean * 0.25;
  const front = cx + dir * (10.2 + air * 0.7) - lean * 0.25;
  const hemY = baseY + 39 - air * 0.6;
  const coat: Pt[] = [
    { x: cx - 8 + lean, y: baseY + 14.5 },
    { x: cx + 8 + lean, y: baseY + 14.5 },
    { x: cx + 7.6 - lean * 0.2, y: baseY + 25 },
    { x: dir > 0 ? front : back, y: hemY },
    { x: cx - dir * 0.5, y: hemY + 0.8 },
    { x: dir > 0 ? back : front, y: hemY - 0.6 },
    { x: cx - 7.4 - lean * 0.2, y: baseY + 25 },
  ];
  g.fillStyle(COLORS.echo, 0.11 * a);
  g.fillPoints(coat, true);
  g.lineStyle(1.5, COLORS.echo, 0.62 * a);
  g.strokePoints(coat, true);

  // Etched hem.
  g.lineStyle(1.2, COLORS.echoBright, 0.72 * a);
  g.strokePoints(
    [
      { x: dir > 0 ? back : front, y: hemY - 0.6 },
      { x: cx - dir * 0.5, y: hemY + 0.8 },
      { x: dir > 0 ? front : back, y: hemY },
    ],
    false,
  );
  g.lineStyle(1, COLORS.echo, 0.48 * a);
  g.lineBetween(cx + dir * 0.6, baseY + 16.5, cx + dir * 1, hemY - 1);

  // Heart prism.
  const lx = cx + lean * 0.7 + dir * 1.2;
  const ly = baseY + 23;
  g.lineStyle(1.1, COLORS.echoBright, 0.72 * a);
  diamond(g, lx, ly, 4.4, 5.4);
  g.strokePath();
  g.fillStyle(COLORS.echoBright, 0.7 * a * pulse);
  diamond(g, lx, ly, 2.1, 2.8);
  g.fillPath();

  // Head: hollow, bright outline, soft core.
  g.fillStyle(0x07171d, 0.65 * a);
  g.fillCircle(hx, hy, 7.4);
  g.fillStyle(COLORS.echoBright, 0.2 * a);
  g.fillCircle(hx, hy, 6.6);
  g.lineStyle(1.6, COLORS.echoBright, 0.82 * a);
  g.strokeCircle(hx, hy, 6.8);
  g.lineStyle(1, COLORS.echo, 0.55 * a);
  g.strokeCircle(hx, hy, 9.2);
  // Facing notch.
  g.fillStyle(COLORS.echoBright, 0.85 * a);
  g.fillEllipse(hx + dir * 3, hy + 0.1, 1.5, 2.8);

  // Broken halo.
  g.lineStyle(1.4, COLORS.echoBright, 0.55 * a);
  g.strokeEllipse(hx, hy - 4.2, 25, 7.6);
  // Finished echoes keep a small steady sigil above them.
  if (pose.finished) {
    const sy = baseY - 9 + Math.sin(time * 2.1 + pose.slot) * 1.6;
    g.fillStyle(COLORS.echoBright, 0.88 * a);
    diamond(g, hx, sy, 3, 4.6);
    g.fillPath();
    g.lineStyle(1, COLORS.echo, 0.44 * a);
    g.strokeCircle(hx, sy, 7.5);
  }
}

// Re-exported for scene's ripple effects.
export { diamond as traceDiamond };
