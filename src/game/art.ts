import type Phaser from 'phaser';
import { VIEW_H, VIEW_W } from './constants';

/** Small runtime-generated textures shared by the renderer. */
export const TEX = {
  glow: 'fx-glow',
  bloom: 'fx-bloom',
  spark: 'fx-spark',
  star: 'fx-star',
  flare: 'fx-flare',
  shaft: 'fx-shaft',
  shadow: 'fx-shadow',
  vignette: 'fx-vignette',
  grain: 'fx-grain',
  beam: 'fx-beam',
} as const;

function createCanvasTexture(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
): void {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.clearRect(0, 0, w, h);
  draw(ctx);
  tex.refresh();
}

export function buildFxTextures(scene: Phaser.Scene): void {
  // Core soft light — wide, even falloff used for almost every glow in the scene.
  createCanvasTexture(scene, TEX.glow, 256, 256, (ctx) => {
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.14, 'rgba(255,255,255,0.86)');
    g.addColorStop(0.32, 'rgba(255,255,255,0.5)');
    g.addColorStop(0.56, 'rgba(255,255,255,0.2)');
    g.addColorStop(0.78, 'rgba(255,255,255,0.06)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  });

  // Very wide atmospheric bloom for ambient washes.
  createCanvasTexture(scene, TEX.bloom, 256, 256, (ctx) => {
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,255,255,0.62)');
    g.addColorStop(0.34, 'rgba(255,255,255,0.36)');
    g.addColorStop(0.64, 'rgba(255,255,255,0.14)');
    g.addColorStop(0.86, 'rgba(255,255,255,0.04)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  });

  createCanvasTexture(scene, TEX.spark, 64, 64, (ctx) => {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.22, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.28)');
    g.addColorStop(0.82, 'rgba(255,255,255,0.05)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  });

  // Four-point glint for crystalline highlights.
  createCanvasTexture(scene, TEX.star, 128, 128, (ctx) => {
    ctx.save();
    ctx.translate(64, 64);
    const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 60);
    halo.addColorStop(0, 'rgba(255,255,255,0.95)');
    halo.addColorStop(0.2, 'rgba(255,255,255,0.5)');
    halo.addColorStop(0.55, 'rgba(255,255,255,0.1)');
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(-64, -64, 128, 128);
    const drawSpike = (angle: number, length: number, width: number): void => {
      ctx.save();
      ctx.rotate(angle);
      const g = ctx.createLinearGradient(-length, 0, length, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.36, 'rgba(255,255,255,0.35)');
      g.addColorStop(0.5, 'rgba(255,255,255,1)');
      g.addColorStop(0.64, 'rgba(255,255,255,0.35)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-length, 0);
      ctx.quadraticCurveTo(0, -width, length, 0);
      ctx.quadraticCurveTo(0, width, -length, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    drawSpike(0, 62, 2.6);
    drawSpike(Math.PI / 2, 62, 2.6);
    drawSpike(Math.PI / 4, 28, 1.5);
    drawSpike(-Math.PI / 4, 28, 1.5);
    ctx.restore();
  });

  // Anamorphic lens streak for hero lights and celebration bursts.
  createCanvasTexture(scene, TEX.flare, 256, 64, (ctx) => {
    ctx.save();
    ctx.translate(128, 32);
    ctx.scale(1, 0.5);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 128);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.12, 'rgba(255,255,255,0.7)');
    g.addColorStop(0.34, 'rgba(255,255,255,0.24)');
    g.addColorStop(0.68, 'rgba(255,255,255,0.06)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-128, -128, 256, 256);
    ctx.restore();
    const core = ctx.createRadialGradient(128, 32, 0, 128, 32, 14);
    core.addColorStop(0, 'rgba(255,255,255,1)');
    core.addColorStop(0.5, 'rgba(255,255,255,0.5)');
    core.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = core;
    ctx.fillRect(100, 4, 56, 56);
  });

  // Soft volumetric light shaft (bright at the top edge, feathering downward).
  createCanvasTexture(scene, TEX.shaft, 128, 256, (ctx) => {
    const img = ctx.createImageData(128, 256);
    for (let y = 0; y < 256; y++) {
      const v = y / 255;
      const down = Math.pow(1 - v, 1.35) * (1 - Math.pow(v, 5) * 0.4);
      for (let x = 0; x < 128; x++) {
        const u = (x / 127) * 2 - 1;
        const edge = Math.pow(Math.max(0, 1 - u * u), 1.7);
        const streak = 0.72 + 0.28 * Math.sin(u * 17.3 + v * 2.4) * Math.sin(u * 6.1 - v * 1.3);
        const a = Math.max(0, Math.min(1, edge * down * streak));
        const i = (y * 128 + x) * 4;
        img.data[i] = 255;
        img.data[i + 1] = 255;
        img.data[i + 2] = 255;
        img.data[i + 3] = Math.round(a * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
  });

  // Soft contact shadow (dark with feathered alpha).
  createCanvasTexture(scene, TEX.shadow, 128, 64, (ctx) => {
    ctx.save();
    ctx.translate(64, 32);
    ctx.scale(1, 0.5);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 64);
    g.addColorStop(0, 'rgba(0,0,0,0.82)');
    g.addColorStop(0.42, 'rgba(0,0,0,0.5)');
    g.addColorStop(0.76, 'rgba(0,0,0,0.16)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-64, -64, 128, 128);
    ctx.restore();
  });

  // Soft horizontal mist band.
  createCanvasTexture(scene, TEX.beam, 256, 96, (ctx) => {
    const img = ctx.createImageData(256, 96);
    for (let y = 0; y < 96; y++) {
      const v = (y / 95) * 2 - 1;
      const band = Math.pow(Math.max(0, 1 - v * v), 1.9);
      for (let x = 0; x < 256; x++) {
        const u = (x / 255) * 2 - 1;
        const side = Math.pow(Math.max(0, 1 - u * u), 1.25);
        const billow = 0.78 + 0.22 * Math.sin(u * 7.2 + v * 2.1) * Math.cos(u * 3.1 - v * 4.2);
        const a = Math.max(0, Math.min(1, band * side * billow));
        const i = (y * 256 + x) * 4;
        img.data[i] = 255;
        img.data[i + 1] = 255;
        img.data[i + 2] = 255;
        img.data[i + 3] = Math.round(a * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
  });

  createCanvasTexture(scene, TEX.vignette, VIEW_W, VIEW_H, (ctx) => {
    const g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H * 0.48, VIEW_H * 0.3, VIEW_W / 2, VIEW_H * 0.5, VIEW_W * 0.64);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.56, 'rgba(0,0,0,0.1)');
    g.addColorStop(0.82, 'rgba(0,0,0,0.38)');
    g.addColorStop(1, 'rgba(0,0,0,0.8)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const top = ctx.createLinearGradient(0, 0, 0, 120);
    top.addColorStop(0, 'rgba(0,0,0,0.42)');
    top.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = top;
    ctx.fillRect(0, 0, VIEW_W, 120);
    const bottom = ctx.createLinearGradient(0, VIEW_H - 130, 0, VIEW_H);
    bottom.addColorStop(0, 'rgba(0,0,0,0)');
    bottom.addColorStop(1, 'rgba(0,0,0,0.58)');
    ctx.fillStyle = bottom;
    ctx.fillRect(0, VIEW_H - 130, VIEW_W, 130);
    // Faint anamorphic glow along the top edge.
    const sheen = ctx.createLinearGradient(0, 0, VIEW_W, 0);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0.035)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, VIEW_W, 2);
  });

  createCanvasTexture(scene, TEX.grain, 180, 180, (ctx) => {
    const img = ctx.createImageData(180, 180);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.floor(Math.random() * 255);
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = Math.floor(Math.random() * 34);
    }
    ctx.putImageData(img, 0, 0);
  });
}
