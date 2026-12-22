import type { ThemeId } from './types';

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
