import { VIEW_H, VIEW_W } from '../constants';
import {
  drawColonnade,
  drawHangingLamp,
  glowWash,
  lightShaft,
  mulberry32,
  scatterStars,
  softScrim,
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
  glowWash(ctx, 905, 232, 660, '104,186,186', 0.3);
  glowWash(ctx, 905, 236, 300, '210,244,236', 0.16);
  glowWash(ctx, 240, 410, 520, '244,184,96', 0.06);
  scatterStars(ctx, rng, 150, 470, '210,238,235', 0.5, 1.4);

  // The great astrolabe.
  const cx = 905;
  const cy = 236;
  ctx.save();
  ctx.translate(cx, cy);
  for (const [r, a, w] of [
    [126, 0.18, 1.5],
    [188, 0.14, 1.2],
    [262, 0.12, 1.2],
    [338, 0.1, 1],
    [414, 0.08, 1],
  ] as Array<[number, number, number]>) {
    ctx.strokeStyle = `rgba(176,226,214,${a})`;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Graduations.
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const long = i % 6 === 0;
    ctx.strokeStyle = `rgba(190,232,222,${long ? 0.24 : 0.1})`;
    ctx.lineWidth = long ? 1.3 : 0.8;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 336, Math.sin(a) * 336);
    ctx.lineTo(Math.cos(a) * (long ? 360 : 348), Math.sin(a) * (long ? 360 : 348));
    ctx.stroke();
  }
  // Tilted orbit rings.
  ctx.save();
  ctx.rotate(-0.34);
  ctx.strokeStyle = 'rgba(244,196,120,0.24)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 296, 78, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(176,226,214,0.15)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 236, 124, 0.5, 0, Math.PI * 2);
  ctx.stroke();
  // Travelling moon on the orbit.
  ctx.fillStyle = 'rgba(255,225,170,0.9)';
  ctx.beginPath();
  ctx.arc(282, 22, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Luminous core disc.
  const moon = ctx.createRadialGradient(-26, -30, 4, 0, 0, 84);
  moon.addColorStop(0, 'rgba(240,252,240,0.62)');
  moon.addColorStop(0.42, 'rgba(124,196,190,0.34)');
  moon.addColorStop(0.82, 'rgba(24,78,82,0.22)');
  moon.addColorStop(1, 'rgba(12,40,46,0.05)');
  ctx.fillStyle = moon;
  ctx.beginPath();
  ctx.arc(0, 0, 84, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,226,170,0.42)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 84, 0, Math.PI * 2);
  ctx.stroke();
  // Crescent shadow.
  ctx.fillStyle = 'rgba(7,24,30,0.44)';
  ctx.beginPath();
  ctx.arc(24, -12, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Highest, faintest gallery of arches.
  drawColonnade(ctx, {
    topY: 176,
    bayW: 150,
    archW: 104,
    springY: 262,
    offset: 30,
    fill: 'rgba(6,20,26,0.55)',
  });

  // Hanging archive lamps in the upper gallery.
  ctx.save();
  for (let i = 0; i < 16; i++) {
    const x = 70 + i * 78 + (rng() - 0.5) * 26;
    const warm = rng() > 0.45;
    drawHangingLamp(
      ctx,
      x,
      282 + rng() * 24,
      20 + rng() * 120,
      warm ? '255,206,132' : '142,232,222',
      2.2 + rng() * 1.6,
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
    fill: 'rgba(4,14,19,0.86)',
  });

  // Archive stacks glimpsed inside a few arches: shelf lines and book spines.
  ctx.save();
  const bays = [-80, 200, 480, 760, 1040, 1320];
  for (let b = 0; b < bays.length; b++) {
    const bx = bays[b] + 45;
    const bw = 190;
    for (let row = 0; row < 4; row++) {
      const y = 420 + row * 50;
      ctx.fillStyle = `rgba(3,10,14,${0.42 - row * 0.03})`;
      ctx.fillRect(bx, y, bw, 5);
      let x = bx + 6;
      while (x < bx + bw - 10) {
        const w = 4 + rng() * 7;
        const h = 16 + rng() * 20;
        ctx.fillStyle = `rgba(${30 + rng() * 30},${58 + rng() * 34},${62 + rng() * 30},0.36)`;
        ctx.fillRect(x, y - h, w, h);
        if (rng() > 0.86) {
          ctx.fillStyle = 'rgba(244,190,110,0.36)';
          ctx.fillRect(x + 1, y - h + 4, w - 2, 1.5);
        }
        x += w + 1.5 + rng() * 2.5;
      }
    }
  }
  ctx.restore();

  // Light pouring through the high arches.
  lightShaft(ctx, [[250, 130], [388, 130], [760, 700], [420, 700]], '154,222,214', 0.075);
  lightShaft(ctx, [[840, 150], [930, 150], [1080, 720], [880, 720]], '255,218,154', 0.045);

  // Low fog band.
  const fog = ctx.createLinearGradient(0, 470, 0, 660);
  fog.addColorStop(0, 'rgba(64,150,150,0)');
  fog.addColorStop(0.55, 'rgba(64,150,150,0.13)');
  fog.addColorStop(1, 'rgba(64,150,150,0)');
  ctx.fillStyle = fog;
  ctx.fillRect(0, 470, VIEW_W, 190);
  glowWash(ctx, 420, 590, 380, '86,176,172', 0.1, 0.35);

  // Nearest framing arches, almost black.
  drawColonnade(ctx, {
    topY: 352,
    bayW: 520,
    archW: 380,
    springY: 446,
    offset: -70,
    fill: 'rgba(2,8,11,0.92)',
  });
  ctx.fillStyle = 'rgba(168,214,206,0.07)';
  ctx.fillRect(0, 352, VIEW_W, 1.5);

  softScrim(ctx, 566, VIEW_H, '2,7,10', 0, 0.9);
  // Faint inner vignette.
  glowWash(ctx, 640, 360, 820, '0,0,0', 0.001);
}
