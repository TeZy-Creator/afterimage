import { VIEW_H, VIEW_W } from '../constants';
import {
  drawColonnade,
  drawHangingLamp,
  glowWash,
  lightShaft,
  mulberry32,
  scatterStars,
  softScrim,
  starGlint,
  verticalGradient,
} from './common';

/** Chapter I — The Low Archive: vaulted stacks under a slow astrolabe moon. */
export function drawArchive(ctx: CanvasRenderingContext2D): void {
  const rng = mulberry32(0xaf7e1);
  verticalGradient(ctx, 0, VIEW_H, [
    [0, '#030a0f'],
    [0.34, '#07171f'],
    [0.6, '#0c2930'],
    [0.8, '#07141a'],
    [1, '#02080b'],
  ]);

  // Sky wash and cold mist.
  glowWash(ctx, 905, 232, 700, '104,186,186', 0.32);
  glowWash(ctx, 905, 236, 320, '210,244,236', 0.18);
  glowWash(ctx, 240, 410, 560, '244,184,96', 0.065);
  glowWash(ctx, 430, 120, 520, '40,104,122', 0.12, 0.72);
  glowWash(ctx, 1180, 470, 420, '30,96,102', 0.14, 0.8);

  // Drifting cloud shelves over the dome.
  ctx.save();
  for (const [cx, cy, rx, ry, a] of [
    [280, 150, 300, 46, 0.07],
    [760, 96, 360, 40, 0.055],
    [1120, 188, 260, 34, 0.06],
    [520, 320, 420, 38, 0.045],
  ] as Array<[number, number, number, number, number]>) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, `rgba(110,188,190,${a})`);
    g.addColorStop(0.55, `rgba(70,148,156,${a * 0.45})`);
    g.addColorStop(1, 'rgba(40,110,120,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  scatterStars(ctx, rng, 190, 500, '210,238,235', 0.55, 1.5);
  for (const [x, y, r, rgb, a] of [
    [142, 92, 6, '214,244,236', 0.55],
    [468, 148, 5, '255,226,176', 0.45],
    [684, 72, 4, '206,242,236', 0.5],
    [1112, 118, 5, '214,244,236', 0.48],
    [1218, 302, 4, '255,226,176', 0.42],
    [356, 286, 4, '206,242,236', 0.36],
  ] as Array<[number, number, number, string, number]>) {
    starGlint(ctx, x, y, r, rgb, a);
  }

  // The great astrolabe.
  const cx = 905;
  const cy = 236;
  ctx.save();
  ctx.translate(cx, cy);
  glowWash(ctx, 0, 0, 380, '132,214,214', 0.18);
  glowWash(ctx, 0, 0, 180, '210,244,236', 0.14);
  for (const [r, a, w] of [
    [126, 0.2, 1.5],
    [188, 0.15, 1.2],
    [262, 0.13, 1.2],
    [338, 0.11, 1],
    [414, 0.085, 1],
  ] as Array<[number, number, number]>) {
    ctx.strokeStyle = `rgba(176,226,214,${a})`;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Fine inner rings.
  for (const [r, a] of [
    [104, 0.16],
    [142, 0.16],
    [206, 0.12],
    [282, 0.1],
  ] as Array<[number, number]>) {
    ctx.strokeStyle = `rgba(244,212,150,${a})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Graduations.
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    const long = i % 8 === 0;
    const mid = i % 4 === 0;
    ctx.strokeStyle = `rgba(190,232,222,${long ? 0.3 : mid ? 0.17 : 0.08})`;
    ctx.lineWidth = long ? 1.4 : 0.8;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 336, Math.sin(a) * 336);
    ctx.lineTo(Math.cos(a) * (long ? 362 : mid ? 350 : 344), Math.sin(a) * (long ? 362 : mid ? 350 : 344));
    ctx.stroke();
  }
  // Tilted orbit rings.
  ctx.save();
  ctx.rotate(-0.34);
  ctx.strokeStyle = 'rgba(244,196,120,0.3)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, 296, 78, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(176,226,214,0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(0, 0, 276, 68, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(176,226,214,0.16)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 236, 124, 0.5, 0, Math.PI * 2);
  ctx.stroke();
  // Travelling moon on the orbit.
  starGlint(ctx, 282, 22, 8, '255,225,170', 0.7);
  ctx.fillStyle = 'rgba(255,238,200,0.96)';
  ctx.beginPath();
  ctx.arc(282, 22, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,225,170,0.5)';
  ctx.beginPath();
  ctx.arc(-212, -44, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Luminous core disc.
  const moon = ctx.createRadialGradient(-26, -30, 4, 0, 0, 86);
  moon.addColorStop(0, 'rgba(244,254,244,0.7)');
  moon.addColorStop(0.42, 'rgba(124,196,190,0.38)');
  moon.addColorStop(0.82, 'rgba(24,78,82,0.24)');
  moon.addColorStop(1, 'rgba(12,40,46,0.05)');
  ctx.fillStyle = moon;
  ctx.beginPath();
  ctx.arc(0, 0, 86, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,226,170,0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 84, 0, Math.PI * 2);
  ctx.stroke();
  // Crescent shadow.
  ctx.fillStyle = 'rgba(7,24,30,0.46)';
  ctx.beginPath();
  ctx.arc(24, -12, 62, 0, Math.PI * 2);
  ctx.fill();
  // Rune tick ring inside the core.
  ctx.strokeStyle = 'rgba(255,232,184,0.28)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(0, 0, 62, a, a + 0.18);
    ctx.stroke();
  }
  starGlint(ctx, 0, 0, 16, '232,252,242', 0.38);
  ctx.restore();

  // Highest, faintest gallery of arches.
  drawColonnade(ctx, {
    topY: 176,
    bayW: 150,
    archW: 104,
    springY: 262,
    offset: 30,
    fill: 'rgba(6,20,26,0.55)',
    fadeUp: 130,
  });

  // Hanging archive lamps in the upper gallery.
  ctx.save();
  for (let i = 0; i < 18; i++) {
    const x = 46 + i * 70 + (rng() - 0.5) * 24;
    const warm = rng() > 0.45;
    drawHangingLamp(
      ctx,
      x,
      276 + rng() * 24,
      20 + rng() * 128,
      warm ? '255,206,132' : '142,232,222',
      2.0 + rng() * 1.7,
    );
  }
  ctx.restore();

  // Middle colonnade.
  drawColonnade(ctx, {
    topY: 286,
    bayW: 280,
    archW: 190,
    springY: 408,
    offset: 60,
    fill: 'rgba(4,14,19,0.88)',
    fadeUp: 190,
  });

  // Carved rim light on the middle arcade and its fluted piers.
  ctx.save();
  for (let bay = -60; bay < VIEW_W + 280; bay += 280) {
    const ax = bay + 45;
    const r = 95;
    const springY = 408;
    ctx.strokeStyle = 'rgba(158,216,208,0.13)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(ax + r, springY, r - 1.5, Math.PI, 0, false);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(244,196,120,0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(ax + r, springY, r - 7, Math.PI * 1.08, Math.PI * 1.92, false);
    ctx.stroke();
    // Keystone.
    ctx.fillStyle = 'rgba(244,204,138,0.42)';
    ctx.beginPath();
    ctx.moveTo(ax + r, springY - r - 5);
    ctx.lineTo(ax + r + 5, springY - r + 7);
    ctx.lineTo(ax + r, springY - r + 11);
    ctx.lineTo(ax + r - 5, springY - r + 7);
    ctx.closePath();
    ctx.fill();
    // Pier capitals where the arc meets the shaft.
    for (const side of [ax - 9, ax + 190 - 5]) {
      ctx.fillStyle = 'rgba(172,224,216,0.1)';
      ctx.fillRect(side, springY - 3, 14, 5);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(side, springY + 2, 14, 4);
    }
  }
  ctx.restore();

  // Archive stacks glimpsed inside the arches: depth, shelf lines and book spines.
  ctx.save();
  for (let b = 0; b < 6; b++) {
    const bay = -60 + b * 280;
    const bx = bay + 56;
    const bw = 168;
    // Alcove recess gradient behind the shelves.
    const alc = ctx.createLinearGradient(0, 410, 0, 630);
    alc.addColorStop(0, 'rgba(18,54,58,0.36)');
    alc.addColorStop(0.55, 'rgba(8,28,34,0.28)');
    alc.addColorStop(1, 'rgba(2,9,12,0.42)');
    ctx.fillStyle = alc;
    ctx.fillRect(bx, 412, bw, 218);
    for (let row = 0; row < 5; row++) {
      const y = 432 + row * 44;
      // Shelf plank with rim highlight.
      const plank = ctx.createLinearGradient(0, y - 3, 0, y + 7);
      plank.addColorStop(0, 'rgba(70,118,116,0.34)');
      plank.addColorStop(0.4, 'rgba(8,26,30,0.8)');
      plank.addColorStop(1, 'rgba(1,6,8,0.9)');
      ctx.fillStyle = plank;
      ctx.fillRect(bx - 3, y - 3, bw + 6, 10);
      ctx.fillStyle = 'rgba(190,232,222,0.16)';
      ctx.fillRect(bx - 3, y - 3, bw + 6, 1);
      // Upright books with varied cloth colours and gilt bands.
      let x = bx + 4;
      while (x < bx + bw - 10) {
        const gap = rng() > 0.82 ? 4 + rng() * 7 : 1;
        const w = 3.5 + rng() * 7;
        const h = 15 + rng() * 22;
        const tone = rng();
        const r = 24 + tone * 44;
        const g = 54 + tone * 44;
        const bl = 58 + tone * 34;
        const bg = ctx.createLinearGradient(0, y - h, 0, y - 1);
        bg.addColorStop(0, `rgba(${Math.round(r + 18)},${Math.round(g + 22)},${Math.round(bl + 20)},0.62)`);
        bg.addColorStop(1, `rgba(${Math.round(r * 0.6)},${Math.round(g * 0.65)},${Math.round(bl * 0.68)},0.5)`);
        ctx.fillStyle = bg;
        ctx.fillRect(x, y - h, w, h);
        ctx.fillStyle = 'rgba(224,246,236,0.2)';
        ctx.fillRect(x, y - h, 1, h);
        if (w > 5 && rng() > 0.55) {
          ctx.fillStyle = 'rgba(244,190,110,0.44)';
          ctx.fillRect(x + 1, y - h + 4, w - 2, 1.4);
          if (rng() > 0.5) ctx.fillRect(x + 1, y - h + 8, w - 2, 1);
        }
        x += w + gap;
      }
      // Occasional gap of leaning books / a candle.
      if (row === 1 && b % 2 === 0) {
        glowWash(ctx, bx + bw * 0.72, y - 15, 46, '255,196,116', 0.32, 0.9);
        ctx.fillStyle = 'rgba(255,236,196,0.9)';
        ctx.fillRect(bx + bw * 0.72 - 1, y - 22, 2.4, 10);
      }
    }
    // Soft shadow cast by each pier over the stacks.
    const shade = ctx.createLinearGradient(bx - 18, 0, bx + 40, 0);
    shade.addColorStop(0, 'rgba(1,7,10,0.5)');
    shade.addColorStop(1, 'rgba(1,7,10,0)');
    ctx.fillStyle = shade;
    ctx.fillRect(bx - 18, 410, 58, 224);
  }
  ctx.restore();

  // Light pouring through the high arches.
  lightShaft(ctx, [[250, 130], [388, 130], [760, 700], [420, 700]], '154,222,214', 0.085);
  lightShaft(ctx, [[840, 150], [930, 150], [1080, 720], [880, 720]], '255,218,154', 0.05);
  lightShaft(ctx, [[610, 190], [668, 190], [820, 720], [700, 720]], '130,214,206', 0.035);

  // Low fog bands.
  const fog = ctx.createLinearGradient(0, 458, 0, 670);
  fog.addColorStop(0, 'rgba(64,150,150,0)');
  fog.addColorStop(0.5, 'rgba(64,150,150,0.15)');
  fog.addColorStop(1, 'rgba(64,150,150,0)');
  ctx.fillStyle = fog;
  ctx.fillRect(0, 458, VIEW_W, 212);
  glowWash(ctx, 420, 592, 420, '86,176,172', 0.12, 0.34);
  glowWash(ctx, 900, 604, 360, '110,196,178', 0.1, 0.3);
  glowWash(ctx, 1130, 584, 240, '244,186,110', 0.07, 0.34);

  // Nearest framing arches, feathered upward into a deep ceiling shadow.
  drawColonnade(ctx, {
    topY: 352,
    bayW: 520,
    archW: 380,
    springY: 446,
    offset: -70,
    fill: 'rgba(2,8,11,0.92)',
    fadeUp: 320,
  });
  ctx.save();
  for (let bay = -70; bay < VIEW_W + 520; bay += 520) {
    const ax = bay + 70;
    const r = 190;
    ctx.strokeStyle = 'rgba(170,220,212,0.11)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ax + r, 446, r + 1.5, Math.PI, 0, false);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(170,220,212,0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(ax + r, 446, r + 10, Math.PI, 0, false);
    ctx.stroke();
    // Column flutes at the edges of the opening.
    for (const px of [ax + 8, ax + 380 - 8]) {
      const g = ctx.createLinearGradient(px - 8, 0, px + 8, 0);
      g.addColorStop(0, 'rgba(150,200,196,0)');
      g.addColorStop(0.5, 'rgba(150,200,196,0.08)');
      g.addColorStop(1, 'rgba(150,200,196,0)');
      ctx.fillStyle = g;
      ctx.fillRect(px - 8, 446, 16, VIEW_H - 446);
    }
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(168,214,206,0.045)';
  ctx.fillRect(0, 352, VIEW_W, 1.5);

  softScrim(ctx, 560, VIEW_H, '2,7,10', 0, 0.92);
  // Faint inner vignette top and corners.
  const top = ctx.createLinearGradient(0, 0, 0, 160);
  top.addColorStop(0, 'rgba(1,4,6,0.5)');
  top.addColorStop(1, 'rgba(1,4,6,0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, VIEW_W, 160);
}
