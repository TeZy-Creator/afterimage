import type { ThemeId } from './types';

export interface ShaftSpec {
  x: number;
  y: number;
  w: number;
  h: number;
  rot: number;
  alpha: number;
  color?: number;
  speed?: number;
  phase?: number;
}

export interface MistSpec {
  x: number;
  y: number;
  w: number;
  h: number;
  alpha: number;
  color: number;
  speed: number;
  phase: number;
  front?: boolean;
}

export interface GlintSpec {
  x: number;
  y: number;
  size: number;
  color: number;
  phase: number;
  speed: number;
}

export interface ThemeStyle {
  id: ThemeId;
  label: string;
  /** CSS accent used for cards and interface details. */
  accentCss: string;
  accentSoftCss: string;
  accentHex: number;
  /** Additive ambient bloom tint and motes. */
  bloom: number;
  mote: number;
  /** Atmospheric lighting tokens: volumetric shafts, mist and drifting particles. */
  ray: number;
  mist: number;
  ambient: number[];
  /** Per-chapter depth layers: light shafts, low mist, twinkling glints and a key flare. */
  shafts: ShaftSpec[];
  mists: MistSpec[];
  glints: GlintSpec[];
  keyFlare: { x: number; y: number; color: number; size: number };
  /** Slab / architecture rendering palette. */
  slabBase: number;
  slabMid: number;
  slabLip: number;
  slabRim: number;
  slabLine: number;
  abyss: number;
}

export const THEMES: Record<ThemeId, ThemeStyle> = {
  archive: {
    id: 'archive',
    label: 'The Low Archive',
    accentCss: '#8fd9cf',
    accentSoftCss: 'rgba(143, 217, 207, 0.16)',
    accentHex: 0x8fd9cf,
    bloom: 0x3c9aa0,
    mote: 0xc4f0e6,
    ray: 0x9fe4da,
    mist: 0x3f9ea0,
    ambient: [0xc4f0e6, 0xffd9a0, 0x8fd9cf],
    shafts: [
      { x: 850, y: 330, w: 300, h: 760, rot: 0.34, alpha: 0.1, color: 0x9fe4da, speed: 0.22, phase: 0.4 },
      { x: 960, y: 300, w: 130, h: 700, rot: 0.44, alpha: 0.07, color: 0xffd9a0, speed: 0.31, phase: 2.1 },
      { x: 230, y: 20, w: 240, h: 780, rot: -0.34, alpha: 0.055, color: 0x8fd9cf, speed: 0.18, phase: 1.3 },
    ],
    mists: [
      { x: 420, y: 585, w: 1020, h: 170, alpha: 0.11, color: 0x3f9ea0, speed: 14, phase: 0.2 },
      { x: 990, y: 610, w: 780, h: 180, alpha: 0.08, color: 0xffd9a0, speed: -10, phase: 2.4 },
      { x: 640, y: 665, w: 1320, h: 140, alpha: 0.07, color: 0x2b7c84, speed: 20, phase: 4.1, front: true },
    ],
    glints: [
      { x: 720, y: 150, size: 22, color: 0xd6f8ee, phase: 0.2, speed: 0.7 },
      { x: 1018, y: 322, size: 26, color: 0xffe6b8, phase: 1.8, speed: 0.55 },
      { x: 1120, y: 172, size: 18, color: 0xc4f0e6, phase: 3.1, speed: 0.82 },
      { x: 244, y: 302, size: 20, color: 0xffe6b8, phase: 4.4, speed: 0.64 },
      { x: 604, y: 438, size: 16, color: 0xc4f0e6, phase: 5.2, speed: 0.9 },
    ],
    keyFlare: { x: 905, y: 236, color: 0xa8ece6, size: 300 },
    slabBase: 0x06141a,
    slabMid: 0x0b222a,
    slabLip: 0x173b45,
    slabRim: 0x8fc7c1,
    slabLine: 0x28545c,
    abyss: 0x1d6870,
  },
  foundry: {
    id: 'foundry',
    label: 'Foundry of Small Hours',
    accentCss: '#f1b172',
    accentSoftCss: 'rgba(241, 177, 114, 0.16)',
    accentHex: 0xf1b172,
    bloom: 0xc4793e,
    mote: 0xffcb90,
    ray: 0xffb066,
    mist: 0xb85c28,
    ambient: [0xffb066, 0xff8848, 0xffe0b0],
    shafts: [
      { x: 1072, y: 130, w: 190, h: 680, rot: 0.2, alpha: 0.1, color: 0xffc47a, speed: 0.26, phase: 0.8 },
      { x: 1180, y: 160, w: 130, h: 620, rot: 0.28, alpha: 0.07, color: 0xff9a50, speed: 0.33, phase: 2.7 },
      { x: 330, y: -10, w: 240, h: 760, rot: -0.3, alpha: 0.05, color: 0xffb066, speed: 0.2, phase: 1.6 },
      { x: 896, y: 590, w: 280, h: 430, rot: 3.14, alpha: 0.12, color: 0xff8a3c, speed: 0.4, phase: 4.2 },
    ],
    mists: [
      { x: 520, y: 590, w: 1140, h: 180, alpha: 0.12, color: 0xb85c28, speed: 12, phase: 0.5 },
      { x: 920, y: 625, w: 880, h: 210, alpha: 0.13, color: 0xff9c52, speed: -16, phase: 2.9 },
      { x: 640, y: 672, w: 1340, h: 150, alpha: 0.08, color: 0xff7b3c, speed: 22, phase: 4.6, front: true },
    ],
    glints: [
      { x: 222, y: 404, size: 24, color: 0xffd08c, phase: 0.4, speed: 0.6 },
      { x: 394, y: 318, size: 20, color: 0xffe0b0, phase: 1.9, speed: 0.76 },
      { x: 1022, y: 204, size: 20, color: 0xffd08c, phase: 3.4, speed: 0.68 },
      { x: 1142, y: 294, size: 26, color: 0xffb066, phase: 4.8, speed: 0.54 },
      { x: 900, y: 535, size: 30, color: 0xffc47a, phase: 5.6, speed: 0.9 },
      { x: 124, y: 126, size: 16, color: 0xffe0b0, phase: 2.3, speed: 0.7 },
    ],
    keyFlare: { x: 900, y: 560, color: 0xffa052, size: 360 },
    slabBase: 0x110d0c,
    slabMid: 0x1c1310,
    slabLip: 0x33231a,
    slabRim: 0xe2aa7e,
    slabLine: 0x5a3c29,
    abyss: 0x8a441f,
  },
  meridian: {
    id: 'meridian',
    label: 'The Glass Meridian',
    accentCss: '#98d8f1',
    accentSoftCss: 'rgba(152, 216, 241, 0.16)',
    accentHex: 0x98d8f1,
    bloom: 0x3f90c0,
    mote: 0xb6e8fb,
    ray: 0x92d6f4,
    mist: 0x336f9e,
    ambient: [0xb6e8fb, 0x9c92f2, 0xffe2a8],
    shafts: [
      { x: 870, y: 300, w: 320, h: 720, rot: 0.07, alpha: 0.12, color: 0x92d6f4, speed: 0.22, phase: 0.3 },
      { x: 930, y: 320, w: 150, h: 660, rot: -0.04, alpha: 0.08, color: 0xc8f0ff, speed: 0.3, phase: 2.2 },
      { x: 250, y: 20, w: 220, h: 760, rot: -0.3, alpha: 0.055, color: 0x9c92f2, speed: 0.19, phase: 1.4 },
    ],
    mists: [
      { x: 460, y: 590, w: 1040, h: 160, alpha: 0.11, color: 0x4d9cd0, speed: 16, phase: 0.2 },
      { x: 910, y: 610, w: 840, h: 180, alpha: 0.12, color: 0x92d6f4, speed: -12, phase: 2.6 },
      { x: 640, y: 668, w: 1320, h: 140, alpha: 0.07, color: 0x336f9e, speed: 20, phase: 4.4, front: true },
    ],
    glints: [
      { x: 870, y: 282, size: 28, color: 0xd6f4ff, phase: 0.1, speed: 0.62 },
      { x: 660, y: 220, size: 20, color: 0xb6e8fb, phase: 1.7, speed: 0.78 },
      { x: 1082, y: 362, size: 22, color: 0xffe2a8, phase: 3.2, speed: 0.56 },
      { x: 142, y: 170, size: 18, color: 0xd6f4ff, phase: 4.5, speed: 0.84 },
      { x: 1090, y: 210, size: 16, color: 0xb6e8fb, phase: 5.4, speed: 0.7 },
    ],
    keyFlare: { x: 870, y: 282, color: 0x92d6f4, size: 330 },
    slabBase: 0x06111d,
    slabMid: 0x0b1e2f,
    slabLip: 0x16344b,
    slabRim: 0x93c9e2,
    slabLine: 0x28506b,
    abyss: 0x1e5a85,
  },
  aperture: {
    id: 'aperture',
    label: 'The White Aperture',
    accentCss: '#f2dfc2',
    accentSoftCss: 'rgba(242, 223, 194, 0.16)',
    accentHex: 0xf2dfc2,
    bloom: 0xc9a572,
    mote: 0xfff1da,
    ray: 0xffe9c4,
    mist: 0x8f9a8c,
    ambient: [0xfff1da, 0xffe2b8, 0xf2dfc2],
    shafts: [
      { x: 905, y: 280, w: 320, h: 740, rot: 0.08, alpha: 0.15, color: 0xffe9c4, speed: 0.2, phase: 0.2 },
      { x: 965, y: 280, w: 160, h: 700, rot: 0.26, alpha: 0.09, color: 0xfff4da, speed: 0.27, phase: 2.0 },
      { x: 185, y: 0, w: 240, h: 760, rot: -0.28, alpha: 0.05, color: 0xbfe0dc, speed: 0.17, phase: 1.1 },
    ],
    mists: [
      { x: 400, y: 580, w: 1000, h: 160, alpha: 0.1, color: 0xb9c7b8, speed: 13, phase: 0.3 },
      { x: 920, y: 610, w: 860, h: 190, alpha: 0.12, color: 0xffe9c4, speed: -11, phase: 2.5 },
      { x: 640, y: 668, w: 1320, h: 140, alpha: 0.08, color: 0xffe2b8, speed: 19, phase: 4.2, front: true },
    ],
    glints: [
      { x: 905, y: 196, size: 30, color: 0xfff6e2, phase: 0.1, speed: 0.58 },
      { x: 760, y: 92, size: 18, color: 0xfff1da, phase: 1.6, speed: 0.74 },
      { x: 1080, y: 130, size: 20, color: 0xffe2b8, phase: 3.0, speed: 0.66 },
      { x: 905, y: 62, size: 18, color: 0xfff6e2, phase: 4.3, speed: 0.8 },
      { x: 620, y: 300, size: 18, color: 0xfff1da, phase: 5.5, speed: 0.7 },
    ],
    keyFlare: { x: 905, y: 196, color: 0xffe9c4, size: 380 },
    slabBase: 0x0a1318,
    slabMid: 0x112028,
    slabLip: 0x1e353e,
    slabRim: 0xe8dcc6,
    slabLine: 0x3b5158,
    abyss: 0x3e6a72,
  },
};

export function themeStyle(theme: ThemeId): ThemeStyle {
  return THEMES[theme] ?? THEMES.archive;
}
