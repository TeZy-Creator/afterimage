import type Phaser from 'phaser';
import { VIEW_H, VIEW_W } from './constants';
import { drawAperture } from './bg/aperture';
import { drawArchive } from './bg/archive';
import { drawFoundry } from './bg/foundry';
import { drawMeridian } from './bg/meridian';
import type { ThemeId } from './types';

const PAINTERS: Record<ThemeId, (ctx: CanvasRenderingContext2D) => void> = {
  archive: drawArchive,
  foundry: drawFoundry,
  meridian: drawMeridian,
  aperture: drawAperture,
};

export const BACKGROUND_KEYS: Record<ThemeId, string> = {
  archive: 'bg-archive',
  foundry: 'bg-foundry',
  meridian: 'bg-meridian',
  aperture: 'bg-aperture',
};

/** Renders the four procedural observatory backdrops into Phaser canvas textures. */
export function buildBackgrounds(scene: Phaser.Scene): void {
  for (const theme of Object.keys(PAINTERS) as ThemeId[]) {
    const key = BACKGROUND_KEYS[theme];
    if (scene.textures.exists(key)) scene.textures.remove(key);
    const tex = scene.textures.createCanvas(key, VIEW_W, VIEW_H);
    if (!tex) continue;
    const ctx = tex.getContext();
    ctx.save();
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    PAINTERS[theme](ctx);
    ctx.restore();
    tex.refresh();
  }
}
