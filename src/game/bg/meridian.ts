import { VIEW_H, VIEW_W } from '../constants';
import {
  drawColonnade,
  glowWash,
  lightShaft,
  mulberry32,
  scatterStars,
  softScrim,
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

  glowWash(ctx, 870, 290, 700, '82,170,224', 0.22);
  glowWash(ctx, 870, 268, 300, '160,236,244', 0.2);
  glowWash(ctx, 250, 500, 460, '128,112,236', 0.1);
  scatterStars(ctx, rng, 190, 500, '206,236,252', 0.55, 1.5);

  // Aurora ribbons.
  ctx.save();
  ctx.lineCap = 'round';
  const ribbons: Array<[string, number, number, number, number, number, number, number]> = [
    ['120,232,232', 0.11, 92, -40, 340, 140, 900, 120],
    ['138,120,236', 0.09, 190, 20, 430, 180, 860, 260],
    ['96,214,188', 0.08, 520, 18, 720, 150, 1120, 80],
  ];
  for (const [rgb, alpha, x1, y1, cx, cy, x2, y2] of ribbons) {
    for (const [width, mul] of [
      [96, 0.26],
      [54, 0.42],
      [22, 0.72],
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
  ctx.strokeStyle = 'rgba(176,228,246,0.2)';
  ctx.lineWidth = 1;
  const links: Array<[number, number]> = [[0, 1], [1, 2], [2, 3], [3, 7], [2, 5], [5, 4], [5, 6], [6, 0], [1, 6]];
  for (const [a, b] of links) {
    ctx.beginPath();
    ctx.moveTo(constellations[a][0], constellations[a][1]);
    ctx.lineTo(constellations[b][0], constellations[b][1]);
    ctx.stroke();
  }
  for (const [x, y] of constellations) {
    glowWash(ctx, x, y, 18, '190,236,250', 0.4);
    ctx.fillStyle = 'rgba(226,246,255,0.9)';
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
  glowWash(ctx, 0, 0, 260, '152,230,244', 0.22);
  const body = ctx.createRadialGradient(-34, -40, 8, 0, 0, 126);
  body.addColorStop(0, 'rgba(234,252,255,0.56)');
  body.addColorStop(0.42, 'rgba(108,196,224,0.3)');
  body.addColorStop(0.84, 'rgba(30,86,128,0.2)');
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
  ctx.strokeStyle = 'rgba(226,250,255,0.12)';
  ctx.lineWidth = 7;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.ellipse(-10, 0, 150 - i * 32, 34 + i * 26, -0.3 + i * 0.12, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(206,244,255,0.42)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 126, 0, Math.PI * 2);
  ctx.stroke();
  // Rotated armillary rings.
  for (const [rx, ry, rot, rgb, a] of [
    [212, 62, -0.38, '158,228,244', 0.3],
    [252, 92, 0.42, '174,172,250', 0.22],
    [176, 132, 1.22, '244,196,120', 0.2],
  ] as Array<[number, number, number, string, number]>) {
    ctx.save();
    ctx.rotate(rot);
    ctx.strokeStyle = `rgba(${rgb},${a})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // Satellites on the rings.
  for (const [x, y, r] of [
    [168, -88, 3.4],
    [-92, 122, 2.6],
    [226, 34, 2.2],
  ] as Array<[number, number, number]>) {
    glowWash(ctx, x, y, 16, '255,226,170', 0.5);
    ctx.fillStyle = 'rgba(255,236,196,0.92)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Moon-path on the glass sea.
  const seaY = 566;
  const sea = ctx.createLinearGradient(0, seaY, 0, VIEW_H);
  sea.addColorStop(0, 'rgba(88,182,216,0.22)');
  sea.addColorStop(0.35, 'rgba(26,82,118,0.2)');
  sea.addColorStop(1, 'rgba(2,8,14,0.86)');
  ctx.fillStyle = sea;
  ctx.fillRect(0, seaY, VIEW_W, VIEW_H - seaY);
  ctx.fillStyle = 'rgba(184,236,252,0.26)';
  ctx.fillRect(0, seaY, VIEW_W, 1.5);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, seaY + 2, VIEW_W, VIEW_H - seaY - 2);
  ctx.clip();
  for (let i = 0; i < 120; i++) {
    const spread = 40 + i * 4.2 + rng() * 30;
    const x = 870 + (rng() - 0.5) * spread * 2;
    const y = seaY + 4 + rng() * 140;
    const w = 14 + rng() * (70 - Math.min(50, i * 0.2));
    ctx.fillStyle = `rgba(${190 + Math.floor(rng() * 40)},${232},${246},${0.04 + rng() * 0.12})`;
    ctx.fillRect(x - w / 2, y, w, 1.2);
  }
  for (let i = 0; i < 44; i++) {
    const x = rng() * VIEW_W;
    const y = seaY + 8 + rng() * 130;
    const w = 20 + rng() * 90;
    ctx.fillStyle = `rgba(120,190,224,${0.03 + rng() * 0.07})`;
    ctx.fillRect(x - w / 2, y, w, 1);
  }
  ctx.restore();

  // Far floating isles / hull shadows along the horizon.
  ctx.fillStyle = 'rgba(4,14,24,0.75)';
  for (const [x, w, h] of [
    [140, 190, 26],
    [1090, 250, 34],
    [640, 120, 18],
  ] as Array<[number, number, number]>) {
    ctx.beginPath();
    ctx.moveTo(x, seaY);
    ctx.quadraticCurveTo(x + w * 0.5, seaY - h, x + w, seaY);
    ctx.closePath();
    ctx.fill();
  }

  // Glass colonnade frames the rotunda.
  drawColonnade(ctx, {
    topY: 70,
    bayW: 256,
    archW: 178,
    springY: 208,
    offset: 34,
    fill: 'rgba(3,11,20,0.72)',
  });
  ctx.save();
  // Highlight edges of the nearest mullions.
  ctx.strokeStyle = 'rgba(152,216,236,0.11)';
  ctx.lineWidth = 1;
  for (let x = -34 + 34 + (256 - 178) / 2; x < VIEW_W; x += 256) {
    ctx.strokeRect(x, 120, 178, 500);
  }
  ctx.restore();
  drawColonnade(ctx, {
    topY: 130,
    bayW: 512,
    archW: 380,
    springY: 312,
    offset: -120,
    fill: 'rgba(2,8,15,0.88)',
  });
  ctx.fillStyle = 'rgba(160,222,240,0.08)';
  ctx.fillRect(0, 130, VIEW_W, 1.5);

  lightShaft(ctx, [[760, 250], [980, 250], [1160, 720], [620, 720]], '128,210,236', 0.06);
  lightShaft(ctx, [[220, 60], [300, 60], [470, 720], [300, 720]], '150,140,244', 0.04);

  // Drifting glass shards.
  ctx.save();
  for (let i = 0; i < 16; i++) {
    const x = rng() * VIEW_W;
    const y = 200 + rng() * 380;
    const s = 5 + rng() * 12;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rng() * Math.PI);
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.55, 0);
    ctx.lineTo(0, s * 0.8);
    ctx.lineTo(-s * 0.45, s * 0.1);
    ctx.closePath();
    ctx.fillStyle = `rgba(164,226,244,${0.05 + rng() * 0.08})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(206,244,255,${0.08 + rng() * 0.1})`;
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  softScrim(ctx, 560, VIEW_H, '2,7,13', 0, 0.9);
}
