export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type ThemeId = 'archive' | 'foundry' | 'meridian' | 'aperture';

export interface PlateDef {
  /** Horizontal centre of the plate. */
  x: number;
  /** Surface line (floor top) the plate rests on. */
  y: number;
  w?: number;
  channel: number;
}

export interface RelayDef {
  /** Horizontal centre of the relay. */
  x: number;
  /** Floor line the relay stands on. */
  y: number;
  channel: number;
}

export interface GateDef {
  /** Horizontal centre of the veil. */
  x: number;
  /** Top of the veil opening. */
  y: number;
  w?: number;
  h: number;
  channel: number;
}

export interface PlatformDef {
  x: number;
  y: number;
  w: number;
  h: number;
  axis: 'x' | 'y';
  distance: number;
  kind: 'osc' | 'channel';
  /** Full oscillation period in seconds (osc). */
  period?: number;
  /** 0..1 phase offset (osc). */
  phase?: number;
  channel?: number;
  speed?: number;
  invert?: boolean;
}

export interface HintDef {
  /** World position for a diegetic annotation. */
  x: number;
  y: number;
  text: string;
  /** Only visible after this many seconds in the chamber. */
  after?: number;
  /** Only visible once the player has folded at least this many times. */
  afterFolds?: number;
  /** Hide after the player has folded this many times. */
  untilFolds?: number;
  /** Anchor style. */
  align?: 'left' | 'center' | 'right';
}

export interface LevelDef {
  id: number;
  name: string;
  kicker: string;
  theme: ThemeId;
  chapter: string;
  spawn: { x: number; y: number };
  exit: { x: number; y: number };
  solids: Rect[];
  plates: PlateDef[];
  relays: RelayDef[];
  gates: GateDef[];
  platforms: PlatformDef[];
  crates: { x: number; y: number }[];
  hazards: Rect[];
  echoCapacity: number;
  parEchoes: number;
  parTime: number;
  channelCount: 1 | 2 | 3 | 4;
  hints: HintDef[];
  /** Optional accent rule shown on the level card. */
  lesson: string;
}

export interface InputFrame {
  left: boolean;
  right: boolean;
  jump: boolean;
  jumpPressed: boolean;
  fold: boolean;
  clear: boolean;
}

export const EMPTY_INPUT: InputFrame = {
  left: false,
  right: false,
  jump: false,
  jumpPressed: false,
  fold: false,
  clear: false,
};

export interface TrajectorySample {
  x: number;
  y: number;
  vx: number;
  vy: number;
  grounded: boolean;
  facing: 1 | -1;
}

export interface EchoRecord {
  id: number;
  trajectory: TrajectorySample[];
}

export interface EchoPose extends TrajectorySample {
  id: number;
  slot: number;
  finished: boolean;
  hidden: boolean;
}

export interface PlateState extends Rect {
  index: number;
  channel: number;
  active: boolean;
}

export interface RelayState extends Rect {
  index: number;
  channel: number;
  on: boolean;
}

export interface GateState extends Rect {
  index: number;
  channel: number;
  open: number;
  solid: boolean;
  target: boolean;
}

export interface PlatformState extends Rect {
  index: number;
  def: PlatformDef;
  dx: number;
  dy: number;
}

export interface CrateState extends Rect {
  index: number;
  vy: number;
  grounded: boolean;
  groundPlatform: number;
  pushCooldown: number;
}

export interface PlayerState extends Rect {
  vx: number;
  vy: number;
  grounded: boolean;
  facing: 1 | -1;
  coyote: number;
  jumpBuffer: number;
  groundPlatform: number;
  groundCrate: number;
  jumping: boolean;
  pushing: number;
}

export type SimPhase = 'active' | 'dying' | 'complete';

export type SimEvent =
  | { type: 'jump'; x: number; y: number; vx: number }
  | { type: 'land'; x: number; y: number; force: number }
  | { type: 'step'; x: number; y: number; facing: 1 | -1 }
  | { type: 'plateOn' | 'plateOff'; index: number; channel: number; x: number; y: number }
  | { type: 'relayOn' | 'relayOff'; index: number; channel: number; x: number; y: number }
  | { type: 'gateOpen' | 'gateClose'; index: number; channel: number; x: number; y: number }
  | { type: 'channel'; channel: number; active: boolean }
  | { type: 'fold'; x: number; y: number; echoId: number }
  | { type: 'clear' }
  | { type: 'death'; x: number; y: number; cause: 'hazard' | 'void' }
  | { type: 'respawn'; cause: 'fold' | 'death' | 'clear' }
  | { type: 'echoSettle'; id: number; slot: number; x: number; y: number }
  | { type: 'push'; x: number; y: number }
  | { type: 'complete'; x: number; y: number; stats: LevelStats };

export interface LevelStats {
  levelId: number;
  timeSec: number;
  folds: number;
  deaths: number;
  echoesAtEnd: number;
  completion: number;
  timeScore: number;
  precisionScore: number;
  unbrokenScore: number;
  total: number;
  grade: 'LUCID' | 'ATTUNED' | 'DRIFTING' | 'FRACTURED';
  parEchoes: number;
  parTime: number;
}

export interface PersistedSettings {
  music: number;
  sfx: number;
  screenShake: boolean;
  reducedMotion: boolean;
  showPrompts: boolean;
  muted: boolean;
}

export interface LevelRecord {
  bestScore: number;
  bestTime: number;
  grade: string;
  completed: boolean;
}

export interface PersistedProgress {
  unlocked: number;
  records: Record<number, LevelRecord>;
  completed: boolean;
}
