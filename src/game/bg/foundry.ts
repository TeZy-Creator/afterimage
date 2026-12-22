import { VIEW_H, VIEW_W } from '../constants';
import {
  drawGear,
  glowWash,
  lightShaft,
  mulberry32,
  scatterStars,
  softScrim,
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
  glowWash(ctx, 910, 610, 640, '255,130,56', 0.36, 0.72);
  glowWash(ctx, 910, 596, 300, '255,190,108', 0.26, 0.65);
  glowWash(ctx, 160, 150, 520, '224,158,92', 0.1);
  scatterStars(ctx, rng, 90, 430, '255,196,130', 0.42, 1.1);

  // Tall furnace-hall windows on the right: soft amber lancets.
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const x = 1000 + i * 82;
    const w = 58;
    const top = 92 + (i % 2) * 18;
    ctx.beginPath();
    ctx.moveTo(x, 520);
    ctx.lineTo(x, top + w / 2);
    ctx.arc(x + w / 2, top + w / 2, w / 2, Math.PI, 0, false);
    ctx.lineTo(x + w, 520);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, top, 0, 520);
    g.addColorStop(0, 'rgba(255,196,116,0.34)');
    g.addColorStop(0.55, 'rgba(236,132,62,0.18)');
    g.addColorStop(1, 'rgba(80,36,18,0.03)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(8,7,7,0.9)';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + w / 2, top);
    ctx.lineTo(x + w / 2, 520);
    ctx.moveTo(x, 300);
    ctx.lineTo(x + w, 300);
    ctx.moveTo(x, 410);
    ctx.lineTo(x + w, 410);
    ctx.stroke();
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
    g.addColorStop(0, 'rgba(5,5,6,0.92)');
    g.addColorStop(0.62, 'rgba(19,14,12,0.86)');
    g.addColorStop(0.86, 'rgba(80,50,28,0.5)');
    g.addColorStop(1, 'rgba(8,7,7,0.92)');
    ctx.fillStyle = g;
    ctx.fillRect(x, top, w, h);
    ctx.fillStyle = 'rgba(255,182,104,0.16)';
    ctx.fillRect(x - 3, top, w + 6, 6);
    ctx.fillStyle = 'rgba(255,178,98,0.1)';
    ctx.fillRect(x - 3, top + 46, w + 6, 3);
  }
  ctx.restore();

  // Great gear cluster.
  drawGear(ctx, 218, 404, 182, 22, 'rgba(7,7,8,0.92)', 0.12, 'rgba(255,176,102,0.12)');
  drawGear(ctx, 394, 318, 98, 14, 'rgba(9,8,8,0.9)', -0.2, 'rgba(255,176,102,0.1)');
  drawGear(ctx, 1142, 294, 134, 18, 'rgba(8,7,8,0.9)', 0.3, 'rgba(255,176,102,0.12)');
  drawGear(ctx, 1020, 204, 62, 11, 'rgba(8,7,8,0.82)', 0.1, 'rgba(255,176,102,0.1)');
  drawGear(ctx, 560, 618, 108, 16, 'rgba(6,6,7,0.94)', -0.1, 'rgba(255,176,102,0.1)');

  // Gantry catwalks.
  ctx.save();
  for (const [y, x0, x1, posts] of [
    [296, 430, 1320, 58],
    [432, -40, 900, 64],
  ] as Array<[number, number, number, number]>) {
    ctx.fillStyle = 'rgba(5,5,6,0.9)';
    ctx.fillRect(x0, y, x1 - x0, 7);
    ctx.fillStyle = 'rgba(255,176,100,0.13)';
    ctx.fillRect(x0, y, x1 - x0, 1.5);
    ctx.strokeStyle = 'rgba(6,6,7,0.86)';
    ctx.lineWidth = 2;
    for (let x = x0; x < x1; x += posts) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - 26);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, y - 25);
      ctx.lineTo(x + posts, y - 25);
      ctx.stroke();
    }
    // Tiny warm marker lamps.
    for (let x = x0 + 30; x < x1; x += posts * 2) {
      glowWash(ctx, x, y - 10, 26, '255,180,96', 0.35, 0.8);
      ctx.fillStyle = 'rgba(255,220,164,0.8)';
      ctx.beginPath();
      ctx.arc(x, y - 10, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Hanging chains.
  ctx.save();
  ctx.strokeStyle = 'rgba(6,6,7,0.8)';
  ctx.lineWidth = 2;
  for (const [x, len] of [
    [86, 156],
    [468, 208],
    [712, 126],
    [1262, 238],
  ] as Array<[number, number]>) {
    ctx.beginPath();
    ctx.moveTo(x, -10);
    ctx.lineTo(x, len);
    ctx.stroke();
    ctx.fillStyle = 'rgba(9,8,8,0.9)';
    ctx.beginPath();
    ctx.arc(x, len + 8, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Furnace mouth.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(824, 610);
  ctx.lineTo(824, 560);
  ctx.arc(888, 560, 64, Math.PI, 0, false);
  ctx.lineTo(952, 610);
  ctx.closePath();
  const mouth = ctx.createLinearGradient(0, 496, 0, 610);
  mouth.addColorStop(0, 'rgba(255,238,196,0.92)');
  mouth.addColorStop(0.35, 'rgba(255,178,92,0.88)');
  mouth.addColorStop(0.8, 'rgba(196,82,34,0.55)');
  mouth.addColorStop(1, 'rgba(70,26,12,0.15)');
  ctx.fillStyle = mouth;
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,8,8,0.95)';
  ctx.lineWidth = 12;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,196,120,0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(818, 610);
  ctx.lineTo(818, 560);
  ctx.arc(888, 560, 70, Math.PI, 0, false);
  ctx.lineTo(958, 610);
  ctx.stroke();
  // Grate bars over the fire.
  ctx.strokeStyle = 'rgba(10,8,8,0.72)';
  ctx.lineWidth = 5;
  for (const x of [848, 876, 904, 930]) {
    ctx.beginPath();
    ctx.moveTo(x, 526);
    ctx.lineTo(x, 608);
    ctx.stroke();
  }
  ctx.restore();

  // Amber shafts and embers.
  lightShaft(ctx, [[860, 520], [960, 520], [1040, 720], [760, 720]], '255,168,82', 0.14);
  lightShaft(ctx, [[100, 80], [220, 80], [500, 720], [290, 720]], '255,190,110', 0.045);
  for (let i = 0; i < 90; i++) {
    const x = rng() * VIEW_W;
    const y = 240 + rng() * 470;
    const r = 0.5 + rng() * 1.9;
    const a = 0.14 + rng() * 0.55;
    glowWash(ctx, x, y, r * 6, '255,170,86', a * 0.4);
    ctx.fillStyle = `rgba(255,${186 + Math.floor(rng() * 50)},${110 + Math.floor(rng() * 60)},${a})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  softScrim(ctx, 540, VIEW_H, '5,5,6', 0, 0.86);
}
