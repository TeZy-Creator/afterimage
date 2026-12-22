import type Phaser from 'phaser';
import { VIEW_H, VIEW_W } from './constants';

/** Small runtime-generated textures shared by the renderer. */
export const TEX = {
  glow: 'fx-glow',
  spark: 'fx-spark',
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
  createCanvasTexture(scene, TEX.glow, 256, 256, (ctx) => {
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.22, 'rgba(255,255,255,0.72)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.26)');
    g.addColorStop(0.78, 'rgba(255,255,255,0.07)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  });

  createCanvasTexture(scene, TEX.spark, 64, 64, (ctx) => {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.85)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.2)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  });

  createCanvasTexture(scene, TEX.vignette, VIEW_W, VIEW_H, (ctx) => {
    const g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H * 0.48, VIEW_H * 0.34, VIEW_W / 2, VIEW_H * 0.5, VIEW_W * 0.62);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.62, 'rgba(0,0,0,0.16)');
    g.addColorStop(1, 'rgba(0,0,0,0.74)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const top = ctx.createLinearGradient(0, 0, 0, 120);
    top.addColorStop(0, 'rgba(0,0,0,0.36)');
    top.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = top;
    ctx.fillRect(0, 0, VIEW_W, 120);
    const bottom = ctx.createLinearGradient(0, VIEW_H - 110, 0, VIEW_H);
    bottom.addColorStop(0, 'rgba(0,0,0,0)');
    bottom.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = bottom;
    ctx.fillRect(0, VIEW_H - 110, VIEW_W, 110);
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
