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
  glowWash(ctx, 905, 196, 760, '255,226,184', 0.34, 0.9);
  glowWash(ctx, 905, 196, 420, '255,244,222', 0.38, 0.9);
  glowWash(ctx, 210, 560, 520, '112,168,188', 0.12);
  glowWash(ctx, 905, 196, 230, '255,250,238', 0.5, 0.9);

  // A few stars still showing at the edges.
  scatterStars(ctx, rng, 90, 360, '236,236,222', 0.34, 1.1);

  const cx = 905;
  const cy = 196;
  ctx.save();
  ctx.translate(cx, cy);

  // Outer rose-window rings.
  for (const [r, a, w] of [
    [312, 0.16, 1.2],
    [268, 0.2, 1.4],
    [238, 0.16, 1],
    [164, 0.26, 1.6],
    [118, 0.22, 1.2],
  ] as Array<[number, number, number]>) {
    ctx.strokeStyle = `rgba(255,241,214,${a})`;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Outer bead studs.
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + 0.13;
    ctx.fillStyle = 'rgba(255,244,220,0.5)';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 290, Math.sin(a) * 290, i % 2 === 0 ? 2.2 : 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Twelve curved petals.
  for (let i = 0; i < 12; i++) {
    ctx.save();
    ctx.rotate((i / 12) * Math.PI * 2);
    const petal = ctx.createLinearGradient(0, -70, 0, -245);
    petal.addColorStop(0, 'rgba(255,247,230,0.05)');
    petal.addColorStop(0.5, 'rgba(255,244,222,0.16)');
    petal.addColorStop(1, 'rgba(255,240,212,0.04)');
    ctx.fillStyle = petal;
    ctx.beginPath();
    ctx.moveTo(-17, -72);
    ctx.quadraticCurveTo(-62, -150, -12, -238);
    ctx.quadraticCurveTo(0, -252, 12, -238);
    ctx.quadraticCurveTo(62, -150, 17, -72);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,245,224,0.3)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    // Inner rib.
    ctx.strokeStyle = 'rgba(255,245,224,0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -78);
    ctx.lineTo(0, -228);
    ctx.stroke();
    // Tip jewel.
    ctx.fillStyle = 'rgba(255,250,236,0.65)';
    ctx.beginPath();
    ctx.arc(0, -234, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Inner wheel and hub.
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate((i / 8) * Math.PI * 2 + Math.PI / 8);
    ctx.strokeStyle = 'rgba(255,244,222,0.22)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, -124);
    ctx.lineTo(0, -160);
    ctx.stroke();
    ctx.restore();
  }
  const hub = ctx.createRadialGradient(0, 0, 2, 0, 0, 60);
  hub.addColorStop(0, 'rgba(255,255,248,1)');
  hub.addColorStop(0.36, 'rgba(255,246,224,0.92)');
  hub.addColorStop(0.72, 'rgba(255,224,172,0.36)');
  hub.addColorStop(1, 'rgba(255,214,154,0)');
  ctx.fillStyle = hub;
  ctx.beginPath();
  ctx.arc(0, 0, 60, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,250,238,0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Rays descending into the chamber.
  lightShaft(ctx, [[820, 250], [1010, 250], [900, 720], [480, 720]], '255,238,208', 0.13);
  lightShaft(ctx, [[880, 236], [960, 236], [1230, 720], [1040, 720]], '255,236,200', 0.09);
  lightShaft(ctx, [[250, 0], [380, 0], [250, 720], [60, 720]], '150,204,212', 0.035);

  // Thin orbital arcs crossing the scene.
  ctx.save();
  for (const [rx, ry, rot, rgb, a] of [
    [520, 150, -0.22, '255,238,208', 0.12],
    [620, 190, 0.16, '178,214,216', 0.09],
    [430, 110, 0.42, '255,224,196', 0.1],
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
    fill: 'rgba(7,20,26,0.8)',
  });
  ctx.save();
  ctx.globalAlpha = 0.42;
  ctx.fillStyle = 'rgba(190,220,220,0.12)';
  ctx.fillRect(0, 300, VIEW_W, 1.5);
  ctx.restore();
  drawColonnade(ctx, {
    topY: 396,
    bayW: 640,
    archW: 452,
    springY: 512,
    offset: -120,
    fill: 'rgba(4,12,17,0.9)',
  });

  // Drifting pale petals and motes.
  for (let i = 0; i < 46; i++) {
    const x = rng() * VIEW_W;
    const y = 130 + rng() * 470;
    const near = Math.hypot(x - cx, y - cy) < 420;
    if (near) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rng() * Math.PI);
      const s = 2 + rng() * 3.6;
      ctx.fillStyle = `rgba(255,236,222,${0.1 + rng() * 0.22})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, s, s * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      glowWash(ctx, x, y, 10 + rng() * 14, '255,236,210', 0.12 + rng() * 0.16);
    }
  }

  // Soft rose shift low in the frame.
  glowWash(ctx, 1180, 540, 360, '232,138,154', 0.08, 0.6);
  glowWash(ctx, 120, 600, 300, '167,155,255', 0.06, 0.6);

  softScrim(ctx, 548, VIEW_H, '4,11,15', 0, 0.88);
}
