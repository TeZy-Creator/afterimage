import { VIEW_H, VIEW_W } from '../constants';
import {
  drawColonnade,
  glowWash,
  lightShaft,
  mulberry32,
  scatterStars,
  softScrim,
  starGlint,
  verticalGradient,
} from './common';

/** Chapter IV — The White Aperture: an iris of light opening above the dark. */
export function drawAperture(ctx: CanvasRenderingContext2D): void {
  const rng = mulberry32(0xa9e27);
  verticalGradient(ctx, 0, VIEW_H, [
    [0, '#050c11'],
    [0.26, '#0c1d25'],
    [0.5, '#18343d'],
    [0.7, '#10252d'],
    [1, '#040b0f'],
  ]);

  // Broad atmosphere behind the rose window.
  glowWash(ctx, 905, 196, 800, '255,226,184', 0.36, 0.9);
  glowWash(ctx, 905, 196, 440, '255,244,222', 0.4, 0.9);
  glowWash(ctx, 210, 560, 560, '112,168,188', 0.14);
  glowWash(ctx, 905, 196, 250, '255,250,238', 0.52, 0.9);
  glowWash(ctx, 330, 210, 460, '124,168,196', 0.1, 0.75);

  // Warm and cool cloud veils.
  ctx.save();
  for (const [cx, cy, rx, ry, rgb, a] of [
    [890, 210, 460, 56, '255,228,190', 0.1],
    [420, 128, 360, 40, '140,190,206', 0.06],
    [1090, 350, 300, 36, '255,214,178', 0.07],
    [580, 420, 420, 42, '120,170,184', 0.05],
  ] as Array<[number, number, number, number, string, number]>) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, `rgba(${rgb},${a})`);
    g.addColorStop(0.55, `rgba(${rgb},${a * 0.42})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // A few stars still showing at the edges.
  scatterStars(ctx, rng, 110, 380, '236,236,222', 0.36, 1.15);
  for (const [x, y, r, rgb, a] of [
    [142, 92, 5, '240,236,220', 0.46],
    [388, 148, 4, '214,232,226', 0.4],
    [636, 76, 4, '255,238,206', 0.4],
    [1214, 148, 4, '236,236,222', 0.4],
    [1136, 84, 3.5, '255,238,206', 0.36],
  ] as Array<[number, number, number, string, number]>) {
    starGlint(ctx, x, y, r, rgb, a);
  }

  const cx = 905;
  const cy = 196;
  ctx.save();
  ctx.translate(cx, cy);

  // Outer rose-window rings.
  for (const [r, a, w] of [
    [336, 0.12, 1],
    [312, 0.2, 1.4],
    [282, 0.13, 1],
    [268, 0.23, 1.5],
    [238, 0.18, 1.1],
    [196, 0.14, 1],
    [164, 0.3, 1.7],
    [138, 0.16, 1],
    [118, 0.26, 1.3],
  ] as Array<[number, number, number]>) {
    ctx.strokeStyle = `rgba(255,241,214,${a})`;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Outer bead studs and double ring tracery.
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2 + 0.13;
    const outer = i % 2 === 0;
    const rad = outer ? 290 : 262;
    ctx.fillStyle = `rgba(255,244,220,${outer ? 0.56 : 0.34})`;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * rad, Math.sin(a) * rad, outer ? 2.4 : 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Radial mullions between outer rings.
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.strokeStyle = `rgba(255,240,212,${i % 2 === 0 ? 0.16 : 0.09})`;
    ctx.lineWidth = i % 2 === 0 ? 1.4 : 0.9;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 150, Math.sin(a) * 150);
    ctx.lineTo(Math.cos(a) * 268, Math.sin(a) * 268);
    ctx.stroke();
  }

  // Twelve curved petals with twin layers and inner ribs.
  for (let i = 0; i < 12; i++) {
    ctx.save();
    ctx.rotate((i / 12) * Math.PI * 2);
    const petal = ctx.createLinearGradient(0, -70, 0, -245);
    petal.addColorStop(0, 'rgba(255,247,230,0.06)');
    petal.addColorStop(0.45, 'rgba(255,244,222,0.2)');
    petal.addColorStop(1, 'rgba(255,240,212,0.05)');
    ctx.fillStyle = petal;
    ctx.beginPath();
    ctx.moveTo(-17, -72);
    ctx.quadraticCurveTo(-64, -150, -13, -238);
    ctx.quadraticCurveTo(0, -254, 13, -238);
    ctx.quadraticCurveTo(64, -150, 17, -72);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,245,224,0.34)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // Inner smaller petal.
    ctx.strokeStyle = 'rgba(255,245,224,0.2)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-8, -94);
    ctx.quadraticCurveTo(-36, -150, -7, -214);
    ctx.quadraticCurveTo(0, -224, 7, -214);
    ctx.quadraticCurveTo(36, -150, 8, -94);
    ctx.closePath();
    ctx.stroke();
    // Inner rib.
    ctx.strokeStyle = 'rgba(255,245,224,0.17)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -78);
    ctx.lineTo(0, -230);
    ctx.stroke();
    // Tip jewel.
    glowWash(ctx, 0, -234, 16, '255,240,210', 0.45);
    ctx.fillStyle = 'rgba(255,250,236,0.8)';
    ctx.beginPath();
    ctx.arc(0, -234, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Inner star tracery and wheel.
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate((i / 8) * Math.PI * 2 + Math.PI / 8);
    ctx.strokeStyle = 'rgba(255,244,222,0.24)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -124);
    ctx.lineTo(0, -160);
    ctx.stroke();
    // Small trefoil at each spoke.
    ctx.fillStyle = 'rgba(255,246,226,0.34)';
    ctx.beginPath();
    ctx.arc(0, -142, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const hub = ctx.createRadialGradient(0, 0, 2, 0, 0, 64);
  hub.addColorStop(0, 'rgba(255,255,250,1)');
  hub.addColorStop(0.36, 'rgba(255,246,224,0.94)');
  hub.addColorStop(0.72, 'rgba(255,224,172,0.4)');
  hub.addColorStop(1, 'rgba(255,214,154,0)');
  ctx.fillStyle = hub;
  ctx.beginPath();
  ctx.arc(0, 0, 64, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,250,238,0.62)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.stroke();
  // Hub spokes.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.strokeStyle = 'rgba(255,248,232,0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
    ctx.lineTo(Math.cos(a) * 33, Math.sin(a) * 33);
    ctx.stroke();
  }
  starGlint(ctx, 0, 0, 26, '255,250,236', 0.5);
  ctx.restore();

  // Rays descending into the chamber.
  lightShaft(ctx, [[820, 250], [1010, 250], [900, 720], [480, 720]], '255,238,208', 0.15);
  lightShaft(ctx, [[880, 236], [960, 236], [1230, 720], [1040, 720]], '255,236,200', 0.1);
  lightShaft(ctx, [[250, 0], [380, 0], [250, 720], [60, 720]], '150,204,212', 0.045);
  lightShaft(ctx, [[700, 300], [760, 300], [640, 720], [520, 720]], '255,234,204', 0.05);

  // Thin orbital arcs crossing the scene.
  ctx.save();
  for (const [rx, ry, rot, rgb, a] of [
    [520, 150, -0.22, '255,238,208', 0.14],
    [620, 190, 0.16, '178,214,216', 0.1],
    [430, 110, 0.42, '255,224,196', 0.12],
  ] as Array<[number, number, number, string, number]>) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.strokeStyle = `rgba(${rgb},${a})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // Distant pale architecture at the far edges.
  drawColonnade(ctx, {
    topY: 300,
    bayW: 320,
    archW: 224,
    springY: 436,
    offset: 64,
    fill: 'rgba(7,20,26,0.82)',
    fadeUp: 170,
  });
  ctx.save();
  for (let bay = -64; bay < VIEW_W + 320; bay += 320) {
    const ax = bay + 48;
    ctx.strokeStyle = 'rgba(236,224,198,0.15)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(ax + 112, 436, 113.5, Math.PI, 0, false);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(236,224,198,0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(ax + 112, 436, 122, Math.PI, 0, false);
    ctx.stroke();
  }
  ctx.restore();
  drawColonnade(ctx, {
    topY: 396,
    bayW: 640,
    archW: 452,
    springY: 512,
    offset: -120,
    fill: 'rgba(4,12,17,0.92)',
    fadeUp: 190,
  });
  ctx.save();
  for (let bay = -120; bay < VIEW_W + 640; bay += 640) {
    const ax = bay + 94;
    ctx.strokeStyle = 'rgba(236,226,204,0.13)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(ax + 226, 512, 227.5, Math.PI, 0, false);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(236,226,204,0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(ax + 226, 512, 238, Math.PI, 0, false);
    ctx.stroke();
    for (const px of [ax + 6, ax + 452 - 6]) {
      const g = ctx.createLinearGradient(px - 9, 0, px + 9, 0);
      g.addColorStop(0, 'rgba(236,226,204,0)');
      g.addColorStop(0.5, 'rgba(236,226,204,0.09)');
      g.addColorStop(1, 'rgba(236,226,204,0)');
      ctx.fillStyle = g;
      ctx.fillRect(px - 9, 512, 18, VIEW_H - 512);
    }
  }
  ctx.restore();

  // Drifting pale petals and motes.
  for (let i = 0; i < 62; i++) {
    const x = rng() * VIEW_W;
    const y = 110 + rng() * 500;
    const near = Math.hypot(x - cx, y - cy) < 460;
    if (near) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rng() * Math.PI);
      const s = 2 + rng() * 4.2;
      const pg = ctx.createLinearGradient(-s, 0, s, 0);
      pg.addColorStop(0, `rgba(255,244,232,${0.26 + rng() * 0.24})`);
      pg.addColorStop(1, `rgba(255,214,178,${0.12 + rng() * 0.14})`);
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.ellipse(0, 0, s, s * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      glowWash(ctx, x, y, 10 + rng() * 16, '255,236,210', 0.12 + rng() * 0.18);
    }
  }

  // Soft rose shift low in the frame.
  glowWash(ctx, 1180, 540, 380, '232,138,154', 0.09, 0.6);
  glowWash(ctx, 120, 600, 320, '167,155,255', 0.07, 0.6);
  glowWash(ctx, 640, 600, 420, '255,228,188', 0.08, 0.3);

  softScrim(ctx, 540, VIEW_H, '4,11,15', 0, 0.9);
  const top = ctx.createLinearGradient(0, 0, 0, 150);
  top.addColorStop(0, 'rgba(3,8,11,0.5)');
  top.addColorStop(1, 'rgba(3,8,11,0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, VIEW_W, 150);
}
