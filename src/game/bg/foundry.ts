import { VIEW_H, VIEW_W } from '../constants';
import {
  drawGear,
  drawHangingLamp,
  glowWash,
  lightShaft,
  mulberry32,
  scatterStars,
  softScrim,
  starGlint,
  verticalGradient,
} from './common';

/** Chapter II — Foundry of Small Hours: brass engines around a banked furnace. */
export function drawFoundry(ctx: CanvasRenderingContext2D): void {
  const rng = mulberry32(0xf0a2d);
  verticalGradient(ctx, 0, VIEW_H, [
    [0, '#060608'],
    [0.3, '#100c0c'],
    [0.56, '#20130e'],
    [0.78, '#170d0a'],
    [1, '#050506'],
  ]);

  // Furnace bloom, banked low behind the machinery.
  glowWash(ctx, 910, 610, 700, '255,130,56', 0.4, 0.72);
  glowWash(ctx, 910, 596, 340, '255,190,108', 0.3, 0.65);
  glowWash(ctx, 160, 150, 560, '224,158,92', 0.12);
  glowWash(ctx, 1090, 170, 420, '255,176,98', 0.12);
  glowWash(ctx, 520, 320, 480, '84,42,22', 0.28, 0.8);

  // Heat smoke / dust in the upper air.
  ctx.save();
  for (let i = 0; i < 7; i++) {
    const cx = 180 + i * 160 + rng() * 60;
    const cy = 120 + rng() * 160;
    const rx = 160 + rng() * 160;
    const ry = 28 + rng() * 26;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, 'rgba(214,132,74,0.07)');
    g.addColorStop(0.6, 'rgba(150,84,46,0.035)');
    g.addColorStop(1, 'rgba(80,40,22,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  scatterStars(ctx, rng, 110, 430, '255,196,130', 0.44, 1.2);

  // Tall furnace-hall windows on the right: glowing amber lancets.
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const x = 1000 + i * 82;
    const w = 58;
    const top = 92 + (i % 2) * 18;
    const bottom = 520;
    const archCx = x + w / 2;
    const archCy = top + w / 2;
    // Soft halo around each lancet.
    glowWash(ctx, archCx, top + 190, 150, '255,176,98', 0.13, 1.5);
    ctx.beginPath();
    ctx.moveTo(x, bottom);
    ctx.lineTo(x, archCy);
    ctx.arc(archCx, archCy, w / 2, Math.PI, 0, false);
    ctx.lineTo(x + w, bottom);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, top, 0, bottom);
    g.addColorStop(0, 'rgba(255,224,160,0.62)');
    g.addColorStop(0.34, 'rgba(255,182,102,0.42)');
    g.addColorStop(0.72, 'rgba(224,116,54,0.22)');
    g.addColorStop(1, 'rgba(80,36,18,0.04)');
    ctx.fillStyle = g;
    ctx.fill();
    // Stained-glass diamonds inside the glass.
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(22,13,10,0.42)';
    ctx.lineWidth = 1.6;
    for (let gy = top + 22; gy < bottom; gy += 36) {
      for (let gx = x + 10 + ((gy / 36) % 2) * 16; gx < x + w; gx += 32) {
        ctx.beginPath();
        ctx.moveTo(gx, gy - 11);
        ctx.lineTo(gx + 11, gy);
        ctx.lineTo(gx, gy + 11);
        ctx.lineTo(gx - 11, gy);
        ctx.closePath();
        ctx.stroke();
        if (rng() > 0.6) {
          ctx.fillStyle = `rgba(255,238,196,${0.06 + rng() * 0.12})`;
          ctx.fill();
        }
      }
    }
    ctx.restore();
    // Stone surround.
    ctx.strokeStyle = 'rgba(8,7,7,0.96)';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,190,116,0.22)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x - 5, bottom);
    ctx.lineTo(x - 5, archCy);
    ctx.arc(archCx, archCy, w / 2 + 5, Math.PI, 0, false);
    ctx.lineTo(x + w + 5, bottom);
    ctx.stroke();
    // Mullions and transoms.
    ctx.strokeStyle = 'rgba(8,7,7,0.95)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(archCx, top);
    ctx.lineTo(archCx, bottom);
    for (const ty of [top + 84, top + 186, top + 290]) {
      ctx.moveTo(x, ty);
      ctx.lineTo(x + w, ty);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,198,126,0.28)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(archCx - 1.8, top + 12);
    ctx.lineTo(archCx - 1.8, bottom);
    ctx.stroke();
    // Window sill.
    ctx.fillStyle = 'rgba(7,6,7,0.96)';
    ctx.fillRect(x - 11, bottom - 5, w + 22, 11);
    ctx.fillStyle = 'rgba(255,186,108,0.3)';
    ctx.fillRect(x - 11, bottom - 5, w + 22, 1.4);
  }
  ctx.restore();

  // Far pipe organ silhouette.
  ctx.save();
  const pipes: Array<[number, number, number]> = [
    [40, 70, 300],
    [118, 44, 250],
    [180, 86, 340],
    [286, 36, 228],
    [342, 58, 286],
    [590, 42, 250],
    [650, 78, 330],
    [760, 48, 270],
    [1216, 46, 310],
  ];
  for (const [x, w, h] of pipes) {
    const top = 600 - h;
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, 'rgba(5,5,6,0.94)');
    g.addColorStop(0.54, 'rgba(19,14,12,0.9)');
    g.addColorStop(0.8, 'rgba(92,56,30,0.55)');
    g.addColorStop(0.92, 'rgba(150,92,48,0.38)');
    g.addColorStop(1, 'rgba(8,7,7,0.94)');
    ctx.fillStyle = g;
    ctx.fillRect(x, top, w, h);
    // Brass collars.
    ctx.fillStyle = 'rgba(255,182,104,0.24)';
    ctx.fillRect(x - 3, top, w + 6, 7);
    ctx.fillStyle = 'rgba(255,178,98,0.14)';
    ctx.fillRect(x - 3, top + 46, w + 6, 3);
    ctx.fillStyle = 'rgba(255,178,98,0.1)';
    ctx.fillRect(x - 3, top + 96, w + 6, 2);
    ctx.fillStyle = 'rgba(4,4,5,0.8)';
    ctx.fillRect(x - 4, top + 7, w + 8, 3);
    // Pipe mouth.
    ctx.fillStyle = 'rgba(3,3,4,0.86)';
    ctx.beginPath();
    ctx.moveTo(x + 6, 600);
    ctx.quadraticCurveTo(x + w / 2, 600 - Math.min(54, w * 0.9), x + w - 6, 600);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,170,92,0.14)';
    ctx.fillRect(x + 8, 600 - Math.min(16, w * 0.28), w - 16, 2);
  }
  ctx.restore();

  // Horizontal steam main crossing behind the gears.
  ctx.save();
  const main = ctx.createLinearGradient(0, 206, 0, 238);
  main.addColorStop(0, 'rgba(62,44,34,0.92)');
  main.addColorStop(0.35, 'rgba(30,22,18,0.96)');
  main.addColorStop(1, 'rgba(8,7,8,0.98)');
  ctx.fillStyle = main;
  ctx.fillRect(430, 208, 600, 26);
  ctx.fillStyle = 'rgba(255,190,118,0.22)';
  ctx.fillRect(430, 208, 600, 2);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fillRect(430, 231, 600, 3);
  for (let x = 462; x < 1000; x += 92) {
    const flange = ctx.createLinearGradient(0, 200, 0, 242);
    flange.addColorStop(0, 'rgba(82,58,42,0.95)');
    flange.addColorStop(0.4, 'rgba(38,27,21,0.96)');
    flange.addColorStop(1, 'rgba(10,8,8,0.98)');
    ctx.fillStyle = flange;
    ctx.fillRect(x, 200, 12, 42);
    ctx.fillStyle = 'rgba(255,196,122,0.28)';
    ctx.fillRect(x, 200, 12, 2);
    ctx.fillStyle = 'rgba(255,200,130,0.4)';
    ctx.beginPath();
    ctx.arc(x + 6, 207, 1.8, 0, Math.PI * 2);
    ctx.arc(x + 6, 235, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  // Pressure gauge.
  ctx.fillStyle = 'rgba(9,8,8,0.96)';
  ctx.beginPath();
  ctx.arc(540, 221, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,188,112,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(540, 221, 17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,238,204,0.8)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(540, 221);
  ctx.lineTo(550, 211);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,218,162,0.9)';
  ctx.beginPath();
  ctx.arc(540, 221, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Great gear cluster.
  glowWash(ctx, 230, 404, 260, '255,164,88', 0.07);
  drawGear(ctx, 218, 404, 182, 22, 'rgba(7,7,8,0.94)', 0.12, 'rgba(255,176,102,0.22)');
  drawGear(ctx, 394, 318, 98, 14, 'rgba(9,8,8,0.92)', -0.2, 'rgba(255,176,102,0.18)');
  drawGear(ctx, 1142, 294, 134, 18, 'rgba(8,7,8,0.92)', 0.3, 'rgba(255,176,102,0.2)');
  drawGear(ctx, 1020, 204, 62, 11, 'rgba(8,7,8,0.85)', 0.1, 'rgba(255,176,102,0.17)');
  drawGear(ctx, 560, 618, 108, 16, 'rgba(6,6,7,0.95)', -0.1, 'rgba(255,176,102,0.16)');
  // Gear hub highlights.
  for (const [gx, gy, gr] of [
    [218, 404, 182],
    [394, 318, 98],
    [1142, 294, 134],
    [1020, 204, 62],
  ] as Array<[number, number, number]>) {
    starGlint(ctx, gx - gr * 0.3, gy - gr * 0.36, 7, '255,190,120', 0.28);
  }

  // Gantry catwalks.
  ctx.save();
  for (const [y, x0, x1, posts] of [
    [296, 430, 1320, 58],
    [432, -40, 900, 64],
  ] as Array<[number, number, number, number]>) {
    // Railings behind the deck.
    ctx.strokeStyle = 'rgba(8,7,8,0.92)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x0, y - 27);
    ctx.lineTo(x1, y - 27);
    ctx.moveTo(x0, y - 14);
    ctx.lineTo(x1, y - 14);
    ctx.stroke();
    for (let x = x0; x < x1; x += posts) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - 28);
      ctx.stroke();
      // Diagonal braces.
      ctx.strokeStyle = 'rgba(16,12,11,0.8)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y - 3);
      ctx.lineTo(x + posts, y - 26);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(8,7,8,0.92)';
      ctx.lineWidth = 2;
    }
    // Deck girder.
    const deck = ctx.createLinearGradient(0, y, 0, y + 10);
    deck.addColorStop(0, 'rgba(16,12,11,0.96)');
    deck.addColorStop(1, 'rgba(4,4,5,0.96)');
    ctx.fillStyle = deck;
    ctx.fillRect(x0, y, x1 - x0, 10);
    ctx.fillStyle = 'rgba(255,186,110,0.28)';
    ctx.fillRect(x0, y, x1 - x0, 1.6);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(x0, y + 10, x1 - x0, 3);
    for (let x = x0 + 10; x < x1; x += 24) {
      ctx.fillStyle = 'rgba(255,188,112,0.26)';
      ctx.beginPath();
      ctx.arc(x, y + 5, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Tiny warm marker lamps.
    for (let x = x0 + 30; x < x1; x += posts * 2) {
      glowWash(ctx, x, y - 10, 28, '255,180,96', 0.38, 0.8);
      ctx.fillStyle = 'rgba(255,224,172,0.92)';
      ctx.beginPath();
      ctx.arc(x, y - 10, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Hanging chains and lamps.
  ctx.save();
  for (const [x, len] of [
    [86, 156],
    [468, 208],
    [712, 126],
    [1262, 238],
  ] as Array<[number, number]>) {
    ctx.strokeStyle = 'rgba(8,7,8,0.86)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x, -10);
    ctx.lineTo(x, len);
    ctx.stroke();
    // Chain links.
    ctx.strokeStyle = 'rgba(255,190,116,0.14)';
    ctx.lineWidth = 1;
    for (let ly = 4; ly < len; ly += 11) {
      ctx.beginPath();
      ctx.ellipse(x, ly, 2.6, 4.2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Hook block.
    ctx.fillStyle = 'rgba(10,8,8,0.96)';
    ctx.beginPath();
    ctx.moveTo(x - 8, len);
    ctx.lineTo(x + 8, len);
    ctx.lineTo(x + 5, len + 15);
    ctx.lineTo(x - 5, len + 15);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,186,110,0.36)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, len + 21, 6, -0.4, Math.PI * 1.15);
    ctx.stroke();
  }
  drawHangingLamp(ctx, 712, 126, 44, '255,196,120', 4);
  drawHangingLamp(ctx, 468, 208, 36, '255,166,88', 3.4);
  ctx.restore();

  // Furnace mouth with inner fire and stone arch.
  ctx.save();
  glowWash(ctx, 888, 560, 280, '255,150,70', 0.34, 0.9);
  // Arch stonework.
  ctx.strokeStyle = 'rgba(10,8,8,0.96)';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(824, 610);
  ctx.lineTo(824, 560);
  ctx.arc(888, 560, 64, Math.PI, 0, false);
  ctx.lineTo(952, 610);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,190,114,0.26)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(814, 610);
  ctx.lineTo(814, 560);
  ctx.arc(888, 560, 74, Math.PI, 0, false);
  ctx.lineTo(962, 610);
  ctx.stroke();
  // Voussoir joints.
  ctx.strokeStyle = 'rgba(255,180,104,0.15)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI + (i / 10) * Math.PI;
    ctx.beginPath();
    ctx.moveTo(888 + Math.cos(a) * 64, 560 + Math.sin(a) * 64);
    ctx.lineTo(888 + Math.cos(a) * 74, 560 + Math.sin(a) * 74);
    ctx.stroke();
  }
  // Fire box.
  ctx.beginPath();
  ctx.moveTo(824, 610);
  ctx.lineTo(824, 560);
  ctx.arc(888, 560, 64, Math.PI, 0, false);
  ctx.lineTo(952, 610);
  ctx.closePath();
  const mouth = ctx.createLinearGradient(0, 496, 0, 610);
  mouth.addColorStop(0, 'rgba(255,244,208,0.98)');
  mouth.addColorStop(0.3, 'rgba(255,186,98,0.94)');
  mouth.addColorStop(0.72, 'rgba(218,94,38,0.7)');
  mouth.addColorStop(1, 'rgba(76,28,12,0.22)');
  ctx.fillStyle = mouth;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Flame tongues.
  for (let i = 0; i < 9; i++) {
    const fx = 836 + i * 13.5 + (rng() - 0.5) * 6;
    const fh = 34 + rng() * 58;
    const fg = ctx.createLinearGradient(0, 600 - fh, 0, 604);
    fg.addColorStop(0, 'rgba(255,246,214,0.06)');
    fg.addColorStop(0.4, 'rgba(255,206,124,0.44)');
    fg.addColorStop(1, 'rgba(255,128,54,0.06)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(fx - 8, 604);
    ctx.quadraticCurveTo(fx - 10, 600 - fh * 0.5, fx + (rng() - 0.5) * 8, 600 - fh);
    ctx.quadraticCurveTo(fx + 9, 600 - fh * 0.45, fx + 8, 604);
    ctx.closePath();
    ctx.fill();
  }
  // Grate bars over the fire.
  ctx.strokeStyle = 'rgba(10,8,8,0.8)';
  ctx.lineWidth = 5;
  for (const x of [848, 876, 904, 930]) {
    ctx.beginPath();
    ctx.moveTo(x, 526);
    ctx.lineTo(x, 608);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,172,94,0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 2, 530);
    ctx.lineTo(x - 2, 604);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(10,8,8,0.8)';
    ctx.lineWidth = 5;
  }
  ctx.restore();
  // Keystone.
  ctx.fillStyle = 'rgba(12,9,8,0.98)';
  ctx.beginPath();
  ctx.moveTo(878, 492);
  ctx.lineTo(898, 492);
  ctx.lineTo(894, 512);
  ctx.lineTo(882, 512);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,194,120,0.45)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,220,164,0.8)';
  ctx.beginPath();
  ctx.arc(888, 502, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Amber shafts and embers.
  lightShaft(ctx, [[860, 520], [960, 520], [1040, 720], [760, 720]], '255,168,82', 0.16);
  lightShaft(ctx, [[100, 80], [220, 80], [500, 720], [290, 720]], '255,190,110', 0.05);
  lightShaft(ctx, [[1020, 120], [1060, 120], [990, 620], [900, 620]], '255,190,110', 0.07);
  for (let i = 0; i < 120; i++) {
    const x = rng() * VIEW_W;
    const y = 160 + rng() * 540;
    const r = 0.5 + rng() * 2;
    const a = 0.12 + rng() * 0.55;
    glowWash(ctx, x, y, r * 7, '255,170,86', a * 0.42);
    ctx.fillStyle = `rgba(255,${186 + Math.floor(rng() * 50)},${110 + Math.floor(rng() * 60)},${a})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (r > 1.9 && rng() > 0.55) starGlint(ctx, x, y, 4, '255,206,140', a * 0.5);
  }

  softScrim(ctx, 532, VIEW_H, '5,5,6', 0, 0.9);
  const top = ctx.createLinearGradient(0, 0, 0, 130);
  top.addColorStop(0, 'rgba(3,3,4,0.52)');
  top.addColorStop(1, 'rgba(3,3,4,0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, VIEW_W, 130);
}
