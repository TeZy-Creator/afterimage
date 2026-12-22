export const VIEW_W = 1280;
export const VIEW_H = 720;

export const TICK_RATE = 60;
export const DT = 1 / TICK_RATE;

export const PLAYER = {
  w: 28,
  h: 42,
  speed: 252,
  accelGround: 3100,
  frictionGround: 3600,
  accelAir: 1950,
  frictionAir: 620,
  gravity: 2650,
  gravityRiseHeld: 1780,
  gravityRiseReleased: 3200,
  maxFall: 920,
  jumpVel: 735,
  coyoteTicks: 6,
  bufferTicks: 7,
} as const;

export const CRATE_SIZE = 44;
export const PUSH_SPEED = 108;
export const DYING_TICKS = 34;
export const GATE_SPEED = 3.4; // open units per second
export const GATE_SOLID_THRESHOLD = 0.5;

export const COLORS = {
  ink: 0x050b10,
  inkDeep: 0x03070a,
  inkSoft: 0x0a161c,
  slate: 0x0e2229,
  slateMid: 0x18343c,
  slateLight: 0x2c5059,
  slateRim: 0x456d75,
  bone: 0xf2ecdf,
  boneDim: 0xb7b3a6,
  mist: 0x7e9aa0,
  ember: 0xf4b860,
  emberBright: 0xffe3a8,
  emberDeep: 0xb96d2c,
  echo: 0x67e8da,
  echoBright: 0xc4fff7,
  echoDeep: 0x1f8b88,
  hazard: 0xe86a4c,
  hazardBright: 0xffb08c,
  channel: [0xf4b860, 0xe88a9a, 0xa79bff, 0xe6e1d3],
  channelCss: ['#f4b860', '#e88a9a', '#a79bff', '#e6e1d3'],
  channelDeep: [0x9a5f22, 0x8d3f52, 0x55479e, 0x7f7a6d],
} as const;

export const HEX = {
  ink: '#050b10',
  inkSoft: '#0a161c',
  bone: '#f2ecdf',
  boneDim: '#b7b3a6',
  mist: '#7e9aa0',
  ember: '#f4b860',
  emberBright: '#ffe3a8',
  echo: '#67e8da',
  echoBright: '#c4fff7',
  hazard: '#e86a4c',
  slateRim: '#456d75',
} as const;
