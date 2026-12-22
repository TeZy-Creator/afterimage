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

/** Chapter III — The Glass Meridian: a rotunda open to the night sea. */
export function drawMeridian(ctx: CanvasRenderingContext2D): void {
  const rng = mulberry32(0x6e21d);
  verticalGradient(ctx, 0, VIEW_H, [
    [0, '#020814'],
    [0.3, '#06172a'],
    [0.58, '#0c2b40'],
    [0.76, '#0a2032'],
    [1, '#02070d'],
  ]);

  glowWash(ctx, 870, 290, 740, '82,170,224', 0.24);
  glowWash(ctx, 870, 268, 320, '160,236,244', 0.22);
  glowWash(ctx, 250, 500, 500, '128,112,236', 0.11);
  glowWash(ctx, 180, 140, 420, '54,132,196', 0.12, 0.8);
  scatterStars(ctx, rng, 240, 510, '206,236,252', 0.58, 1.5);

  // Deep-space cloud band along the milky meridian.
  ctx.save();
  for (const [cx, cy, rx, ry, a] of [
    [840, 210, 440, 54, 0.1],
    [560, 86, 360, 36, 0.06],
    [1020, 420, 380, 42, 0.08],
    [310, 310, 320, 40, 0.055],
  ] as Array<[number, number, number, number, number]>) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, `rgba(110,196,240,${a})`);
    g.addColorStop(0.55, `rgba(74,142,214,${a * 0.42})`);
    g.addColorStop(1, 'rgba(30,70,140,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Bright stars with glints.
  for (const [x, y, r, rgb, a] of [
    [116, 84, 5, '214,242,255', 0.55],
    [360, 156, 4, '186,180,250', 0.46],
    [540, 66, 5, '214,242,255', 0.52],
    [682, 262, 4, '255,226,170', 0.42],
    [1134, 92, 5, '206,238,252', 0.5],
    [1218, 214, 4, '255,226,170', 0.44],
    [470, 332, 3.5, '214,242,255', 0.36],
    [1050, 452, 4, '186,230,250', 0.32],
  ] as Array<[number, number, number, string, number]>) {
    starGlint(ctx, x, y, r, rgb, a);
  }

  // Aurora ribbons.
  ctx.save();
  ctx.lineCap = 'round';
  const ribbons: Array<[string, number, number, number, number, number, number, number]> = [
    ['120,232,232', 0.13, 92, -40, 340, 140, 900, 120],
    ['138,120,236', 0.1, 190, 20, 430, 180, 860, 260],
    ['96,214,188', 0.09, 520, 18, 720, 150, 1120, 80],
    ['170,236,250', 0.07, 640, 260, 900, 60, 1240, 190],
  ];
  for (const [rgb, alpha, x1, y1, cx, cy, x2, y2] of ribbons) {
    for (const [width, mul] of [
      [112, 0.2],
      [66, 0.36],
      [34, 0.56],
      [12, 0.8],
    ] as Array<[number, number]>) {
      const g = ctx.createLinearGradient(x1, y1, x2, y2);
      g.addColorStop(0, `rgba(${rgb},0)`);
      g.addColorStop(0.3, `rgba(${rgb},${alpha * mul})`);
      g.addColorStop(0.72, `rgba(${rgb},${alpha * mul * 0.8})`);
      g.addColorStop(1, `rgba(${rgb},0)`);
      ctx.strokeStyle = g;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(cx, cy, x2, y2);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Constellation study, upper left.
  ctx.save();
  const constellations: Array<[number, number]> = [
    [96, 214], [146, 170], [206, 186], [250, 136], [292, 190], [236, 234], [168, 242], [332, 118],
  ];
  ctx.strokeStyle = 'rgba(176,228,246,0.22)';
  ctx.lineWidth = 1;
  const links: Array<[number, number]> = [[0, 1], [1, 2], [2, 3], [3, 7], [2, 5], [5, 4], [5, 6], [6, 0], [1, 6]];
  for (const [a, b] of links) {
    ctx.beginPath();
    ctx.moveTo(constellations[a][0], constellations[a][1]);
    ctx.lineTo(constellations[b][0], constellations[b][1]);
    ctx.stroke();
  }
  for (const [x, y] of constellations) {
    glowWash(ctx, x, y, 22, '190,236,250', 0.42);
    starGlint(ctx, x, y, 5, '206,240,255', 0.5);
    ctx.fillStyle = 'rgba(232,248,255,0.96)';
    ctx.beginPath();
    ctx.arc(x, y, 1.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // The glass meridian: a great armillary sphere.
  const cx = 870;
  const cy = 282;
  ctx.save();
  ctx.translate(cx, cy);
  glowWash(ctx, 0, 0, 300, '152,230,244', 0.24);
  const body = ctx.createRadialGradient(-34, -40, 8, 0, 0, 126);
  body.addColorStop(0, 'rgba(240,254,255,0.62)');
  body.addColorStop(0.42, 'rgba(108,196,224,0.34)');
  body.addColorStop(0.84, 'rgba(30,86,128,0.22)');
  body.addColorStop(1, 'rgba(10,40,70,0.06)');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, 126, 0, Math.PI * 2);
  ctx.fill();
  // Surface swirls.
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, 126, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(226,250,255,0.14)';
  ctx.lineWidth = 7;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.ellipse(-10, 0, 150 - i * 26, 34 + i * 22, -0.3 + i * 0.1, 0, Math.PI * 2);
    ctx.stroke();
  }
  const sheen = ctx.createLinearGradient(-90, -120, 60, 40);
  sheen.addColorStop(0, 'rgba(255,255,255,0.3)');
  sheen.addColorStop(0.4, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.arc(-30, -36, 82, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(206,244,255,0.5)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, 0, 126, 0, Math.PI * 2);
  ctx.stroke();
  // Inner glass rings.
  for (const [r, a] of [
    [98, 0.2],
    [68, 0.16],
    [34, 0.16],
  ] as Array<[number, number]>) {
    ctx.strokeStyle = `rgba(214,246,255,${a})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Meridian lines inside the orb.
  ctx.strokeStyle = 'rgba(214,246,255,0.14)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i / 6) * Math.PI);
    ctx.beginPath();
    ctx.ellipse(0, 0, 126, 34 + (i % 2) * 22, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // Rotated armillary rings.
  for (const [rx, ry, rot, rgb, a, w] of [
    [212, 62, -0.38, '158,228,244', 0.36, 1.8],
    [252, 92, 0.42, '174,172,250', 0.26, 1.6],
    [176, 132, 1.22, '244,196,120', 0.24, 1.6],
    [280, 44, 0.08, '206,244,255', 0.18, 1.2],
  ] as Array<[number, number, number, string, number, number]>) {
    ctx.save();
    ctx.rotate(rot);
    ctx.strokeStyle = `rgba(${rgb},${a})`;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(${rgb},${a * 0.42})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx - 8, Math.max(4, ry - 5), 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // Satellites on the rings.
  for (const [x, y, r, rgb] of [
    [168, -88, 4, '255,226,170'],
    [-92, 122, 3, '214,246,255'],
    [226, 34, 2.6, '255,226,170'],
    [-226, -42, 2.4, '190,224,255'],
    [64, -152, 2.4, '214,246,255'],
  ] as Array<[number, number, number, string]>) {
    glowWash(ctx, x, y, 22, rgb, 0.5);
    starGlint(ctx, x, y, 6, rgb, 0.55);
    ctx.fillStyle = 'rgba(255,244,218,0.96)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  starGlint(ctx, -34, -42, 15, '224,250,255', 0.36);
  ctx.restore();

  // Moon-path on the glass sea.
  const seaY = 566;
  const sea = ctx.createLinearGradient(0, seaY, 0, VIEW_H);
  sea.addColorStop(0, 'rgba(88,182,216,0.26)');
  sea.addColorStop(0.35, 'rgba(26,82,118,0.22)');
  sea.addColorStop(1, 'rgba(2,8,14,0.9)');
  ctx.fillStyle = sea;
  ctx.fillRect(0, seaY, VIEW_W, VIEW_H - seaY);
  // Horizon glow line.
  const horizon = ctx.createLinearGradient(0, 0, VIEW_W, 0);
  horizon.addColorStop(0, 'rgba(184,236,252,0)');
  horizon.addColorStop(0.5, 'rgba(214,246,255,0.34)');
  horizon.addColorStop(1, 'rgba(184,236,252,0)');
  ctx.fillStyle = horizon;
  ctx.fillRect(0, seaY, VIEW_W, 2);
  glowWash(ctx, 870, seaY, 420, '132,214,242', 0.16, 0.2);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, seaY + 2, VIEW_W, VIEW_H - seaY - 2);
  ctx.clip();
  for (let i = 0; i < 160; i++) {
    const spread = 40 + i * 3.6 + rng() * 30;
    const x = 870 + (rng() - 0.5) * spread * 2;
    const y = seaY + 4 + rng() * 148;
    const w = 14 + rng() * (74 - Math.min(52, i * 0.18));
    ctx.fillStyle = `rgba(${190 + Math.floor(rng() * 40)},${232},${246},${0.04 + rng() * 0.14})`;
    ctx.fillRect(x - w / 2, y, w, 1.3);
  }
  for (let i = 0; i < 64; i++) {
    const x = rng() * VIEW_W;
    const y = seaY + 8 + rng() * 140;
    const w = 20 + rng() * 100;
    ctx.fillStyle = `rgba(120,190,224,${0.03 + rng() * 0.08})`;
    ctx.fillRect(x - w / 2, y, w, 1);
  }
  // Glassy diagonal reflection bands.
  for (let i = 0; i < 6; i++) {
    const gx = 200 + i * 190 + rng() * 40;
    const sheen = ctx.createLinearGradient(gx - 60, 0, gx + 80, 0);
    sheen.addColorStop(0, 'rgba(160,224,250,0)');
    sheen.addColorStop(0.5, `rgba(160,224,250,${0.03 + rng() * 0.035})`);
    sheen.addColorStop(1, 'rgba(160,224,250,0)');
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.moveTo(gx - 30, seaY + 2);
    ctx.lineTo(gx + 36, seaY + 2);
    ctx.lineTo(gx + 90, VIEW_H);
    ctx.lineTo(gx - 70, VIEW_H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Far floating isles / hull shadows along the horizon.
  ctx.fillStyle = 'rgba(4,14,24,0.78)';
  for (const [x, w, h] of [
    [140, 190, 26],
    [1090, 250, 34],
    [640, 120, 18],
    [470, 150, 20],
  ] as Array<[number, number, number]>) {
    ctx.beginPath();
    ctx.moveTo(x, seaY);
    ctx.quadraticCurveTo(x + w * 0.5, seaY - h, x + w, seaY);
    ctx.closePath();
    ctx.fill();
  }
  // Tiny beacon lights on the isles.
  for (const [x, y] of [
    [236, seaY - 13],
    [1212, seaY - 17],
    [546, seaY - 9],
  ] as Array<[number, number]>) {
    glowWash(ctx, x, y, 24, '255,222,166', 0.55);
    ctx.fillStyle = 'rgba(255,236,196,0.95)';
    ctx.beginPath();
    ctx.arc(x, y, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glass colonnade frames the rotunda.
  drawColonnade(ctx, {
    topY: 70,
    bayW: 256,
    archW: 178,
    springY: 208,
    offset: 34,
    fill: 'rgba(3,11,20,0.76)',
    fadeUp: 80,
  });
  ctx.save();
  // Highlight edges of the far mullions.
  for (let x = 34 + (256 - 178) / 2; x < VIEW_W; x += 256) {
    ctx.strokeStyle = 'rgba(152,216,236,0.16)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, 208);
    ctx.arc(x + 89, 208, 89, Math.PI, 0, false);
    ctx.lineTo(x + 178, VIEW_H);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(152,216,236,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 8, 208);
    ctx.arc(x + 89, 208, 97, Math.PI, 0, false);
    ctx.stroke();
  }
  ctx.restore();
  // Hanging glass pendants along the high colonnade.
  for (let i = 0; i < 7; i++) {
    const px = 110 + i * 178;
    const py = 144 + (i % 3) * 26;
    ctx.strokeStyle = 'rgba(190,228,244,0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px, 70);
    ctx.lineTo(px, py);
    ctx.stroke();
    glowWash(ctx, px, py + 5, 26, '168,232,250', 0.32);
    ctx.fillStyle = 'rgba(220,246,255,0.8)';
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + 3.4, py + 6);
    ctx.lineTo(px, py + 12);
    ctx.lineTo(px - 3.4, py + 6);
    ctx.closePath();
    ctx.fill();
  }
  drawColonnade(ctx, {
    topY: 130,
    bayW: 512,
    archW: 380,
    springY: 312,
    offset: -120,
    fill: 'rgba(2,8,15,0.9)',
    fadeUp: 150,
  });
  ctx.save();
  for (let bay = -120; bay < VIEW_W + 512; bay += 512) {
    const ax = bay + 66;
    ctx.strokeStyle = 'rgba(166,224,244,0.13)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(ax + 190, 312, 191.5, Math.PI, 0, false);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(166,224,244,0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(ax + 190, 312, 202, Math.PI, 0, false);
    ctx.stroke();
    // Frosted pier strips.
    for (const px of [ax + 6, ax + 380 - 6]) {
      const g = ctx.createLinearGradient(px - 8, 0, px + 8, 0);
      g.addColorStop(0, 'rgba(170,224,244,0)');
      g.addColorStop(0.5, 'rgba(170,224,244,0.1)');
      g.addColorStop(1, 'rgba(170,224,244,0)');
      ctx.fillStyle = g;
      ctx.fillRect(px - 8, 312, 16, VIEW_H - 312);
    }
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(160,222,240,0.07)';
  ctx.fillRect(0, 130, VIEW_W, 1.5);

  lightShaft(ctx, [[760, 250], [980, 250], [1160, 720], [620, 720]], '128,210,236', 0.075);
  lightShaft(ctx, [[220, 60], [300, 60], [470, 720], [300, 720]], '150,140,244', 0.05);
  lightShaft(ctx, [[560, 268], [640, 268], [700, 720], [530, 720]], '190,236,252', 0.04);

  // Drifting glass shards.
  ctx.save();
  for (let i = 0; i < 24; i++) {
    const x = rng() * VIEW_W;
    const y = 190 + rng() * 390;
    const s = 5 + rng() * 13;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rng() * Math.PI);
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.55, 0);
    ctx.lineTo(0, s * 0.8);
    ctx.lineTo(-s * 0.45, s * 0.1);
    ctx.closePath();
    const sg = ctx.createLinearGradient(-s * 0.5, -s, s * 0.5, s * 0.8);
    sg.addColorStop(0, `rgba(226,248,255,${0.14 + rng() * 0.12})`);
    sg.addColorStop(0.55, `rgba(144,214,240,${0.05 + rng() * 0.07})`);
    sg.addColorStop(1, `rgba(88,148,224,${0.04 + rng() * 0.05})`);
    ctx.fillStyle = sg;
    ctx.fill();
    ctx.strokeStyle = `rgba(212,244,255,${0.14 + rng() * 0.12})`;
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  softScrim(ctx, 552, VIEW_H, '2,7,13', 0, 0.92);
  const top = ctx.createLinearGradient(0, 0, 0, 150);
  top.addColorStop(0, 'rgba(1,4,10,0.5)');
  top.addColorStop(1, 'rgba(1,4,10,0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, VIEW_W, 150);
}
