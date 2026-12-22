import Phaser from 'phaser';
import { buildFxTextures, TEX } from './art';
import { BACKGROUND_KEYS, buildBackgrounds } from './backgrounds';
import { COLORS, DT, PLAYER, VIEW_H, VIEW_W } from './constants';
import {
  drawCrate,
  drawEcho,
  drawExit,
  drawGate,
  drawHazard,
  drawPlate,
  drawPlatform,
  drawPlatformGuide,
  drawPlayer,
  drawRelay,
  drawSolid,
} from './draw';
import { Simulation } from './simulation';
import { THEMES, themeStyle, type ThemeStyle } from './themes';
import type {
  EchoPose,
  InputFrame,
  LevelDef,
  LevelStats,
  PersistedSettings,
  SimEvent,
  ThemeId,
  TrajectorySample,
} from './types';

export interface SceneBridge {
  /** Called once per fixed simulation tick. Held keys are persistent; edges are consumed once. */
  sampleInput(): InputFrame;
  /** Called with every simulation event for audio and UI reactions. */
  onSimEvents(events: SimEvent[]): void;
  /** Called once when a chamber is completed. */
  onLevelComplete(stats: LevelStats): void;
  /** Called once the Phaser scene has built all procedural textures. */
  onSceneReady(): void;
}

export interface GameSession {
  sim: Simulation;
  level: LevelDef;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: number;
  alpha: number;
  gravity: number;
  drag: number;
  img: Phaser.GameObjects.Image;
}

interface Ripple {
  active: boolean;
  x: number;
  y: number;
  age: number;
  dur: number;
  r0: number;
  r1: number;
  color: number;
  width: number;
  flatten: number;
}

interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  size: number;
  alpha: number;
  img: Phaser.GameObjects.Image;
}

const FLOOR_Y = 640;
const STAND_Y = FLOOR_Y - PLAYER.h;
const ATTRACT_DURATION = 11.6;
const ATTRACT_PLATE = { x: 956, y: 628, w: 68 };
const ATTRACT_GATE = { x: 1052, y: 372, w: 26, h: 268 };
const ATTRACT_EXIT = { x: 1188, y: FLOOR_Y };
const ATTRACT_SPAWN = 792;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function smooth(u: number): number {
  const t = clamp(u, 0, 1);
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function randRange(lo: number, hi: number): number {
  return lo + Math.random() * (hi - lo);
}

export class GameScene extends Phaser.Scene {
  private bridge!: SceneBridge;

  private bgImage!: Phaser.GameObjects.Image;
  private ambientA!: Phaser.GameObjects.Image;
  private ambientB!: Phaser.GameObjects.Image;
  private keyFlare!: Phaser.GameObjects.Image;
  private exitFlare!: Phaser.GameObjects.Image;
  private exitStar!: Phaser.GameObjects.Image;
  private shaftImgs: Phaser.GameObjects.Image[] = [];
  private mistImgs: Phaser.GameObjects.Image[] = [];
  private glintImgs: Phaser.GameObjects.Image[] = [];
  private grain!: Phaser.GameObjects.TileSprite;
  private flash!: Phaser.GameObjects.Rectangle;
  private gBack!: Phaser.GameObjects.Graphics;
  private gWorld!: Phaser.GameObjects.Graphics;
  private gActors!: Phaser.GameObjects.Graphics;
  private gFront!: Phaser.GameObjects.Graphics;

  private glowPool: Phaser.GameObjects.Image[] = [];
  private glowCursor = 0;
  private particleImgs: Phaser.GameObjects.Image[] = [];
  private particles: Particle[] = [];
  private particleCursor = 0;
  private moteImgs: Phaser.GameObjects.Image[] = [];
  private motes: Mote[] = [];
  private ripples: Ripple[] = [];

  private theme: ThemeStyle = THEMES.archive;
  private clock = 0;
  private attractT = 0;
  private attractGateOpen = 0;
  private attractExitT = 0;
  private attractDustAcc = 0;
  private attractEchoSettled = false;
  private attractFolded = false;
  private attractDone = false;
  private attractLanded = false;

  private mode: 'attract' | 'level' = 'attract';
  private level: LevelDef | null = null;
  private sim: Simulation | null = null;
  private running = false;
  private paused = false;
  private acc = 0;
  private completeGlowT = 0;
  private completeSent = false;

  private settings: PersistedSettings = {
    music: 0.72,
    sfx: 0.8,
    screenShake: true,
    reducedMotion: false,
    showPrompts: true,
    muted: false,
  };

  constructor() {
    super({ key: 'GameScene' });
  }

  // ----------------------------------------------------------- scene lifecycle

  create(): void {
    this.bridge = this.registry.get('bridge') as SceneBridge;
    buildFxTextures(this);
    buildBackgrounds(this);

    this.bgImage = this.add
      .image(VIEW_W / 2, VIEW_H / 2, BACKGROUND_KEYS.archive)
      .setDepth(0)
      .setScale(1.045);
    for (let i = 0; i < 3; i++) {
      this.mistImgs.push(
        this.add
          .image(0, 0, TEX.beam)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(0.5)
          .setVisible(false),
      );
    }
    for (let i = 0; i < 4; i++) {
      this.shaftImgs.push(
        this.add
          .image(0, 0, TEX.shaft)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(0.75)
          .setVisible(false),
      );
    }
    this.ambientA = this.add
      .image(860, 250, TEX.glow)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(1)
      .setDisplaySize(860, 620);
    this.ambientB = this.add
      .image(250, 560, TEX.glow)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(1)
      .setDisplaySize(700, 560);
    this.keyFlare = this.add
      .image(860, 250, TEX.flare)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(1.2)
      .setTint(0xa8ece6)
      .setAlpha(0.2);
    for (let i = 0; i < 6; i++) {
      this.glintImgs.push(
        this.add
          .image(0, 0, TEX.star)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(1.35)
          .setVisible(false),
      );
    }
    this.exitFlare = this.add
      .image(0, 0, TEX.flare)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(10)
      .setVisible(false);
    this.exitStar = this.add
      .image(0, 0, TEX.star)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(10)
      .setVisible(false);

    this.gBack = this.add.graphics().setDepth(2);
    this.gWorld = this.add.graphics().setDepth(4);
    this.gActors = this.add.graphics().setDepth(6);
    this.gFront = this.add.graphics().setDepth(7).setBlendMode(Phaser.BlendModes.ADD);

    for (let i = 0; i < 56; i++) {
      const img = this.add
        .image(0, 0, TEX.glow)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(3)
        .setVisible(false);
      this.glowPool.push(img);
    }

    for (let i = 0; i < 190; i++) {
      const img = this.add
        .image(0, 0, TEX.spark)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(8)
        .setVisible(false);
      this.particleImgs.push(img);
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 1,
        size: 8,
        color: 0xffffff,
        alpha: 1,
        gravity: 0,
        drag: 0,
        img,
      });
    }

    for (let i = 0; i < 46; i++) {
      const img = this.add
        .image(0, 0, TEX.spark)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(9)
        .setVisible(false);
      this.moteImgs.push(img);
      this.motes.push({
        x: Math.random() * VIEW_W,
        y: Math.random() * VIEW_H,
        vx: randRange(-8, 8),
        vy: randRange(-14, -3),
        phase: Math.random() * Math.PI * 2,
        size: randRange(3, 15),
        alpha: randRange(0.07, 0.3),
        img,
      });
    }

    for (let i = 0; i < 26; i++) {
      this.ripples.push({
        active: false,
        x: 0,
        y: 0,
        age: 0,
        dur: 0.5,
        r0: 8,
        r1: 70,
        color: 0xffffff,
        width: 2,
        flatten: 0.5,
      });
    }

    this.add.image(VIEW_W / 2, VIEW_H / 2, TEX.vignette).setDepth(20);
    this.grain = this.add
      .tileSprite(VIEW_W / 2, VIEW_H / 2, VIEW_W, VIEW_H, TEX.grain)
      .setDepth(21)
      .setAlpha(0.42)
      .setBlendMode(Phaser.BlendModes.SCREEN);
    this.flash = this.add
      .rectangle(VIEW_W / 2, VIEW_H / 2, VIEW_W, VIEW_H, 0xfff2d8, 1)
      .setDepth(19)
      .setAlpha(0);

    this.applyTheme('archive');
    this.setAttract('archive');
    this.bridge.onSceneReady();
  }

  // --------------------------------------------------------------- public API

  applySettings(settings: PersistedSettings): void {
    this.settings = { ...settings };
  }

  setAttract(theme: ThemeId): void {
    this.mode = 'attract';
    this.level = null;
    this.sim = null;
    this.running = false;
    this.paused = false;
    this.acc = 0;
    this.completeSent = false;
    this.attractT = 0;
    this.attractGateOpen = 0;
    this.attractExitT = 0;
    this.attractDustAcc = 0;
    this.attractFolded = false;
    this.attractEchoSettled = false;
    this.attractDone = false;
    this.clearLiveEffects();
    this.applyTheme(theme);
  }

  startLevel(level: LevelDef): void {
    this.mode = 'level';
    this.level = level;
    this.sim = new Simulation(level);
    this.running = false;
    this.paused = false;
    this.acc = 0;
    this.completeGlowT = 0;
    this.completeSent = false;
    this.clearLiveEffects();
    this.applyTheme(level.theme);
  }

  setRunning(running: boolean): void {
    this.running = running;
    if (!running) this.acc = 0;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) this.acc = 0;
  }

  retryAttempt(): void {
    const sim = this.sim;
    if (!sim) return;
    this.acc = 0;
    this.completeGlowT = 0;
    this.completeSent = false;
    this.handleSimEvents(sim.retryCurrent());
  }

  clearTimeline(): void {
    const sim = this.sim;
    if (!sim) return;
    this.acc = 0;
    this.completeGlowT = 0;
    this.completeSent = false;
    this.handleSimEvents(sim.clearAll());
  }

  getSession(): GameSession | null {
    return this.sim && this.level ? { sim: this.sim, level: this.level } : null;
  }

  // ------------------------------------------------------------ frame handling

  update(_time: number, deltaMs: number): void {
    const rawDt = Math.min(0.05, Math.max(0, deltaMs / 1000));

    if (this.mode === 'attract') {
      this.clock += rawDt;
      this.attractT += rawDt;
      this.updateMotes(rawDt, true);
      this.updateParticles(rawDt);
      this.updateRipples(rawDt);
      this.advanceAttract(rawDt);
      this.updateAtmosphere();
      this.renderAttract();
      this.scrollGrain(rawDt);
      this.updateAmbientPulse();
      return;
    }

    const sim = this.sim;
    if (!sim || !this.level) return;

    if (!this.paused) {
      this.clock += rawDt;
      this.updateMotes(rawDt, false);
      this.updateParticles(rawDt);
      this.updateRipples(rawDt);
      this.updateAtmosphere();

      if (this.running && !this.isComplete(sim)) {
        this.acc += Math.min(0.1, deltaMs / 1000);
        let steps = 0;
        while (this.acc >= DT && steps < 5 && !this.isComplete(sim)) {
          this.acc -= DT;
          const events = sim.step(this.bridge.sampleInput());
          this.handleSimEvents(events);
          steps++;
        }
        if (steps >= 5 || this.isComplete(sim)) this.acc = 0;
      }
      if (this.isComplete(sim) && this.completeSent) {
        this.completeGlowT = Math.min(2.4, this.completeGlowT + rawDt);
      }
      this.scrollGrain(rawDt);
    }

    this.renderLevel(rawDt);
    this.updateAmbientPulse();
  }

  private isComplete(sim: Simulation): boolean {
    return sim.phase === 'complete';
  }

  private applyTheme(theme: ThemeId): void {
    this.theme = themeStyle(theme);
    if (!this.bgImage) return;
    const style = this.theme;
    this.bgImage.setTexture(BACKGROUND_KEYS[theme]).setPosition(VIEW_W / 2, VIEW_H / 2);
    this.ambientA
      .setTint(style.bloom)
      .setPosition(theme === 'aperture' ? 900 : 870, theme === 'aperture' ? 210 : 250);
    this.ambientB
      .setTint(theme === 'foundry' ? 0xd07038 : style.accentHex)
      .setPosition(theme === 'foundry' ? 900 : theme === 'aperture' ? 320 : 250, theme === 'foundry' ? 600 : 560);

    style.shafts.forEach((spec, i) => {
      const img = this.shaftImgs[i];
      if (!img) return;
      img
        .setPosition(spec.x, spec.y)
        .setDisplaySize(spec.w, spec.h)
        .setRotation(spec.rot)
        .setTint(spec.color ?? style.ray)
        .setAlpha(spec.alpha)
        .setDepth(0.75)
        .setVisible(true);
    });
    style.mists.forEach((spec, i) => {
      const img = this.mistImgs[i];
      if (!img) return;
      img
        .setPosition(spec.x, spec.y)
        .setDisplaySize(spec.w, spec.h)
        .setTint(spec.color)
        .setAlpha(spec.alpha)
        .setDepth(spec.front ? 5.4 : 0.5)
        .setVisible(true);
    });
    style.glints.forEach((spec, i) => {
      const img = this.glintImgs[i];
      if (!img) return;
      img
        .setPosition(spec.x, spec.y)
        .setTint(spec.color)
        .setDisplaySize(spec.size, spec.size)
        .setAlpha(0.4)
        .setVisible(true);
    });
    // Themes with fewer layers than the previous one must not leave stragglers behind.
    this.shaftImgs.forEach((img, i) => {
      if (i >= style.shafts.length) img.setVisible(false);
    });
    this.mistImgs.forEach((img, i) => {
      if (i >= style.mists.length) img.setVisible(false);
    });
    this.glintImgs.forEach((img, i) => {
      if (i >= style.glints.length) img.setVisible(false);
    });
    this.keyFlare
      .setPosition(style.keyFlare.x, style.keyFlare.y)
      .setDisplaySize(style.keyFlare.size, style.keyFlare.size * 0.36)
      .setTint(style.keyFlare.color)
      .setAlpha(0.22);
    if (this.motes.length) {
      for (let i = 0; i < this.motes.length; i++) {
        const warm = i % 6 === 0;
        this.motes[i].img.setTint(warm ? style.ambient[1] ?? style.mote : style.mote);
      }
    }
  }

  private updateAmbientPulse(): void {
    if (!this.ambientA) return;
    const moving = this.settings.reducedMotion ? 0.5 : Math.sin(this.clock * 0.36);
    this.ambientA.setAlpha(0.16 + 0.045 * moving);
    this.ambientB.setAlpha(0.09 + 0.03 * Math.cos(this.clock * 0.28));
  }

  private updateAtmosphere(): void {
    const t = this.clock;
    const reduced = this.settings.reducedMotion;
    const style = this.theme;
    if (!this.bgImage) return;

    // Slow camera-breathing parallax on the painted backdrop.
    const drift = reduced ? 0.15 : 1;
    this.bgImage.setPosition(
      VIEW_W / 2 + Math.sin(t * 0.11) * 7.5 * drift,
      VIEW_H / 2 + Math.cos(t * 0.09) * 4.5 * drift,
    );

    style.shafts.forEach((spec, i) => {
      const img = this.shaftImgs[i];
      if (!img) return;
      const speed = spec.speed ?? 0.24;
      const phase = spec.phase ?? i * 1.3;
      const swing = reduced ? 0 : Math.sin(t * 0.13 + phase) * 0.012;
      const breathe = reduced ? 0.86 : 0.84 + 0.16 * Math.sin(t * speed * 2.1 + phase);
      img.setRotation(spec.rot + swing).setAlpha(spec.alpha * (0.86 + 0.24 * breathe));
    });

    style.mists.forEach((spec, i) => {
      const img = this.mistImgs[i];
      if (!img) return;
      const sway = reduced ? 0 : Math.sin(t * 0.16 + spec.phase) * 34;
      const bob = reduced ? 0 : Math.sin(t * 0.23 + spec.phase * 1.7) * 5;
      const pulse = reduced ? 0.9 : 0.86 + 0.14 * Math.sin(t * 0.3 + spec.phase * 2.1);
      img.setPosition(spec.x + sway, spec.y + bob).setAlpha(spec.alpha * pulse);
    });

    style.glints.forEach((spec, i) => {
      const img = this.glintImgs[i];
      if (!img) return;
      const tw = reduced ? 0.6 : 0.5 + 0.5 * Math.sin(t * spec.speed * 1.9 + spec.phase);
      const glow = tw * tw;
      const size = spec.size * (0.72 + 0.55 * glow);
      img.setDisplaySize(size, size).setAlpha(0.18 + 0.62 * glow);
      if (!reduced) img.setRotation(Math.sin(t * 0.35 + spec.phase) * 0.22);
    });

    const flare = reduced ? 0.8 : 0.78 + 0.22 * Math.sin(t * 0.5);
    this.keyFlare.setAlpha(0.16 + 0.13 * flare).setScale(
      (style.keyFlare.size * (0.96 + 0.05 * flare)) / 256,
      (style.keyFlare.size * 0.36 * (0.96 + 0.05 * flare)) / 64,
    );
  }

  private placeExitFlare(x: number, y: number, boost: number): void {
    const t = this.clock;
    const reduced = this.settings.reducedMotion;
    const pulse = reduced ? 0.75 : 0.72 + 0.28 * Math.sin(t * 2.1);
    this.exitFlare
      .setPosition(x, y)
      .setDisplaySize(210 + boost * 170, 40 + boost * 32)
      .setTint(0xffd9a0)
      .setAlpha((0.26 + boost * 0.34) * (0.85 + 0.15 * pulse))
      .setVisible(true);
    this.exitStar
      .setPosition(x, y - 2)
      .setDisplaySize(54 + boost * 46, 54 + boost * 46)
      .setTint(0xfff3dc)
      .setAlpha(0.38 + boost * 0.36 + 0.1 * pulse)
      .setRotation(reduced ? 0 : Math.sin(t * 0.32) * 0.16)
      .setVisible(true);
  }

  private scrollGrain(dt: number): void {
    if (!this.grain) return;
    if (this.settings.reducedMotion) {
      this.grain.setAlpha(0.26);
      return;
    }
    this.grain.tilePositionX += dt * 38;
    this.grain.tilePositionY += dt * 17;
  }

  private clearLiveEffects(): void {
    for (const p of this.particles) {
      p.active = false;
      p.img.setVisible(false);
    }
    for (const r of this.ripples) r.active = false;
    this.glowCursor = 0;
    for (const img of this.glowPool) img.setVisible(false);
    if (this.gFront) this.gFront.clear();
    if (this.gBack) this.gBack.clear();
  }

  // ------------------------------------------------------------ glows & pools

  private resetGlowFrame(): void {
    this.glowCursor = 0;
    for (const img of this.glowPool) img.setVisible(false);
  }

  private addGlow(
    x: number,
    y: number,
    radius: number,
    color: number,
    alpha: number,
    flatten = 1,
    depth = 3,
  ): void {
    if (this.glowCursor >= this.glowPool.length || alpha <= 0.005) return;
    const img = this.glowPool[this.glowCursor++];
    img
      .setPosition(x, y)
      .setScale(radius / 128, (radius * flatten) / 128)
      .setTint(color)
      .setAlpha(alpha)
      .setDepth(depth)
      .setVisible(true);
  }

  private addRipple(
    x: number,
    y: number,
    color: number,
    opts: { dur?: number; r0?: number; r1?: number; width?: number; flatten?: number } = {},
  ): void {
    const { dur = 0.55, r0 = 8, r1 = 72, width = 2.2, flatten = 0.5 } = opts;
    const r = this.ripples.find((entry) => !entry.active) ?? this.ripples[0];
    r.active = true;
    r.x = x;
    r.y = y;
    r.age = 0;
    r.dur = dur;
    r.r0 = r0;
    r.r1 = r1;
    r.color = color;
    r.width = width;
    r.flatten = flatten;
  }

  private updateRipples(dt: number): void {
    for (const r of this.ripples) {
      if (!r.active) continue;
      r.age += dt;
      if (r.age >= r.dur) r.active = false;
    }
  }

  private drawRipples(): void {
    const g = this.gFront;
    for (const r of this.ripples) {
      if (!r.active) continue;
      const u = clamp(r.age / r.dur, 0, 1);
      const ease = 1 - Math.pow(1 - u, 3);
      const rad = r.r0 + (r.r1 - r.r0) * ease;
      const alpha = Math.pow(1 - u, 1.5) * 0.85;
      if (alpha <= 0.01) continue;
      g.lineStyle(Math.max(0.6, r.width * (1 - u * 0.55)), r.color, alpha);
      g.strokeEllipse(r.x, r.y, rad * 2, rad * 2 * r.flatten);
    }
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    life: number,
    size: number,
    color: number,
    alpha = 1,
    gravity = 0,
    drag = 0,
  ): void {
    let chosen: Particle | null = null;
    const total = this.particles.length;
    for (let i = 0; i < total; i++) {
      const p = this.particles[(this.particleCursor + i) % total];
      if (!p.active) {
        chosen = p;
        this.particleCursor = (this.particleCursor + i + 1) % total;
        break;
      }
    }
    if (!chosen) return;
    chosen.active = true;
    chosen.x = x;
    chosen.y = y;
    chosen.vx = vx;
    chosen.vy = vy;
    chosen.life = life;
    chosen.maxLife = life;
    chosen.size = size;
    chosen.color = color;
    chosen.alpha = alpha;
    chosen.gravity = gravity;
    chosen.drag = drag;
    chosen.img.setPosition(x, y).setTint(color).setAlpha(alpha).setVisible(true);
    chosen.img.setScale(size / 64);
  }

  private addBurst(
    x: number,
    y: number,
    opts: {
      count: number;
      colors: number[];
      speed: [number, number];
      angle?: [number, number];
      life?: [number, number];
      size?: [number, number];
      alpha?: number;
      gravity?: number;
      drag?: number;
    },
  ): void {
    const reduced = this.settings.reducedMotion;
    const count = reduced ? Math.max(2, Math.ceil(opts.count * 0.5)) : opts.count;
    const [a0, a1] = opts.angle ?? [0, Math.PI * 2];
    const [s0, s1] = opts.speed;
    const [l0, l1] = opts.life ?? [0.35, 0.8];
    const [z0, z1] = opts.size ?? [6, 16];
    const spScale = reduced ? 0.7 : 1;
    for (let i = 0; i < count; i++) {
      const ang = randRange(a0, a1);
      const sp = randRange(s0, s1) * spScale;
      this.spawnParticle(
        x + randRange(-3, 3),
        y + randRange(-3, 3),
        Math.cos(ang) * sp,
        Math.sin(ang) * sp,
        randRange(l0, l1),
        randRange(z0, z1),
        opts.colors[Math.floor(Math.random() * opts.colors.length)],
        opts.alpha ?? 0.95,
        opts.gravity ?? 0,
        opts.drag ?? 1.4,
      );
    }
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.img.setVisible(false);
        continue;
      }
      p.vy += p.gravity * dt;
      const damp = Math.max(0, 1 - p.drag * dt);
      p.vx *= damp;
      p.vy *= damp;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const ratio = p.life / p.maxLife;
      p.img.setPosition(p.x, p.y);
      p.img.setAlpha(p.alpha * clamp(ratio * 1.7, 0, 1));
      p.img.setScale((p.size / 64) * (0.45 + 0.55 * ratio));
    }
  }

  private updateMotes(dt: number, attract: boolean): void {
    const slow = this.settings.reducedMotion ? 0.2 : 1;
    for (let i = 0; i < this.motes.length; i++) {
      const m = this.motes[i];
      m.x += m.vx * dt * slow;
      m.y += m.vy * dt * slow;
      if (m.y < -20) {
        m.y = VIEW_H + 20;
        m.x = Math.random() * VIEW_W;
      }
      if (m.x < -20) m.x = VIEW_W + 20;
      else if (m.x > VIEW_W + 20) m.x = -20;
      const sway = this.settings.reducedMotion ? 0 : Math.sin(this.clock * 0.7 + m.phase) * 10;
      m.img.setPosition(m.x + sway, m.y);
      m.img.setScale(m.size / 64);
      const twinkle = 0.72 + 0.28 * Math.sin(this.clock * 0.9 + m.phase * 2.1);
      m.img.setAlpha(m.alpha * twinkle * (attract ? 1 : 0.9));
      m.img.setVisible(true);
    }
  }

  // -------------------------------------------------------------- attract loop

  private resetAttractLoop(): void {
    this.attractT -= ATTRACT_DURATION;
    this.attractGateOpen = 0;
    this.attractFolded = false;
    this.attractEchoSettled = false;
    this.attractDone = false;
    this.attractLanded = false;
    this.attractExitT = 0;
  }

  private attractGoldPose(t: number): { pose: TrajectorySample; alpha: number; running: boolean } {
    const base: TrajectorySample = {
      x: ATTRACT_SPAWN,
      y: STAND_Y,
      vx: 0,
      vy: 0,
      grounded: true,
      facing: 1,
    };
    if (t < 0.12) return { pose: base, alpha: 0, running: false };
    if (t < 1.0) {
      if (t < 0.35) return { pose: base, alpha: clamp((t - 0.12) / 0.25, 0, 1), running: false };
      const u = smooth((t - 0.35) / 0.65);
      return {
        pose: { ...base, x: lerp(ATTRACT_SPAWN, 942, u), vx: PLAYER.speed, facing: 1 },
        alpha: 1,
        running: true,
      };
    }
    if (t < 2.75) {
      return { pose: { ...base, x: 942, vx: 0 }, alpha: 1, running: false };
    }
    if (t < 3.1) return { pose: { ...base, x: ATTRACT_SPAWN }, alpha: 0, running: false };
    if (t < 3.35) {
      return { pose: base, alpha: clamp((t - 3.1) / 0.18, 0, 1), running: false };
    }
    if (t < 4.6) {
      const u = smooth((t - 3.35) / 1.25);
      return {
        pose: { ...base, x: lerp(ATTRACT_SPAWN, 1084, u), vx: PLAYER.speed, facing: 1 },
        alpha: 1,
        running: true,
      };
    }
    if (t < 5.18) {
      const u = (t - 4.6) / 0.58;
      return {
        pose: {
          ...base,
          x: lerp(1084, 1142, smooth(u)),
          y: STAND_Y - 94 * Math.sin(Math.PI * u),
          vx: PLAYER.speed,
          vy: -Math.cos(Math.PI * u) * 420,
          grounded: false,
        },
        alpha: 1,
        running: false,
      };
    }
    if (t < 5.6) {
      const u = smooth((t - 5.18) / 0.37);
      return {
        pose: { ...base, x: lerp(1142, 1168, u), vx: PLAYER.speed, facing: 1 },
        alpha: clamp((5.6 - t) / 0.3, 0, 1),
        running: true,
      };
    }
    return { pose: base, alpha: 0, running: false };
  }

  private attractPlateActive(t: number): boolean {
    return (t >= 1.0 && t < 2.75) || (t >= 2.86 && t < 11.35);
  }

  private advanceAttract(dt: number): void {
    const t = this.attractT;
    if (t >= ATTRACT_DURATION) this.resetAttractLoop();
    const now = this.attractT;
    const plateOn = this.attractPlateActive(now);
    this.attractGateOpen = clamp(this.attractGateOpen + (plateOn ? 3.4 : -3.4) * dt, 0, 1);

    // Dust kicked up by the running courier.
    const gold = this.attractGoldPose(now);
    if (gold.running && gold.alpha > 0.4) {
      this.attractDustAcc += dt;
      if (this.attractDustAcc > 0.105) {
        this.attractDustAcc = 0;
        this.addBurst(gold.pose.x + 8, FLOOR_Y - 2, {
          count: 1,
          colors: [this.theme.slabRim, this.theme.mote],
          speed: [8, 26],
          angle: [Math.PI * 1.12, Math.PI * 1.88],
          life: [0.25, 0.5],
          size: [4, 9],
          alpha: 0.5,
          gravity: -10,
        });
      }
    } else {
      this.attractDustAcc = 0.08;
    }

    // The fold.
    if (!this.attractFolded && now >= 2.75) {
      this.attractFolded = true;
      const x = 956;
      const y = STAND_Y + 21;
      this.addRipple(x, y, COLORS.ember, { r0: 12, r1: 108, dur: 0.62, width: 2.4, flatten: 0.86 });
      this.addRipple(x, y, COLORS.echo, { r0: 6, r1: 84, dur: 0.72, width: 2, flatten: 0.86 });
      this.addBurst(x, y, {
        count: 24,
        colors: [COLORS.ember, COLORS.emberBright, COLORS.echo, COLORS.echoBright],
        speed: [60, 230],
        life: [0.4, 0.85],
        size: [6, 14],
        drag: 2.2,
      });
      this.doFlash(0xffe8bc, 0.2);
      this.doShake(90, 0.003);
    }

    // The echo settles onto the plate.
    if (!this.attractEchoSettled && now >= 2.86) {
      this.attractEchoSettled = true;
      this.addRipple(956, FLOOR_Y - 3, COLORS.echo, { r0: 8, r1: 66, dur: 0.7, width: 2, flatten: 0.36 });
      this.addBurst(956, STAND_Y + 20, {
        count: 9,
        colors: [COLORS.echo, COLORS.echoBright],
        speed: [18, 72],
        angle: [0, Math.PI * 2],
        life: [0.35, 0.75],
        size: [5, 11],
        alpha: 0.8,
      });
    }

    // Landing after the celebratory leap.
    if (!this.attractLanded && now >= 5.18) {
      this.attractLanded = true;
      this.addBurst(1142, FLOOR_Y - 2, {
        count: 7,
        colors: [this.theme.slabRim, COLORS.emberBright],
        speed: [20, 78],
        angle: [Math.PI * 1.1, Math.PI * 1.9],
        life: [0.25, 0.5],
        size: [4, 10],
        alpha: 0.65,
      });
    }

    // Crossing the threshold.
    if (!this.attractDone && now >= 5.3) {
      this.attractDone = true;
      this.attractExitT = now;
      this.addBurst(ATTRACT_EXIT.x, FLOOR_Y - 36, {
        count: 34,
        colors: [COLORS.ember, COLORS.emberBright, 0xfff6e2],
        speed: [40, 210],
        angle: [0, Math.PI * 2],
        life: [0.45, 1.1],
        size: [6, 15],
        drag: 1.5,
      });
      this.addRipple(ATTRACT_EXIT.x, FLOOR_Y - 4, COLORS.ember, {
        r0: 10,
        r1: 130,
        dur: 0.8,
        width: 2.6,
        flatten: 0.36,
      });
      this.doFlash(0xffedc8, 0.16);
    }
  }

  private renderAttract(): void {
    const t = this.attractT;
    const theme = this.theme;
    const gold = this.attractGoldPose(t);
    const echoVisible = t >= 2.86 && t < 11.45;
    const echoAlpha = echoVisible ? clamp((11.45 - t) / 0.3, 0, 1) : 0;
    const plateOn = this.attractPlateActive(t);
    const exitAge = this.attractDone ? Math.max(0, t - this.attractExitT) : 0;
    const exitBoost = this.attractDone ? 0.5 + 0.5 * Math.exp(-exitAge * 1.1) : 0;

    this.resetGlowFrame();
    this.gBack.clear();
    this.gWorld.clear();
    this.gActors.clear();
    this.gFront.clear();
    this.placeExitFlare(ATTRACT_EXIT.x, FLOOR_Y - 40, exitBoost);

    const plateW = ATTRACT_PLATE.w;
    const plate = {
      index: 0,
      channel: 0,
      active: plateOn,
      x: ATTRACT_PLATE.x - plateW / 2,
      y: ATTRACT_PLATE.y,
      w: plateW,
      h: 18,
    };
    const gate = {
      index: 0,
      channel: 0,
      target: plateOn,
      open: this.attractGateOpen,
      solid: this.attractGateOpen < 0.5,
      x: ATTRACT_GATE.x - ATTRACT_GATE.w / 2,
      y: ATTRACT_GATE.y,
      w: ATTRACT_GATE.w,
      h: ATTRACT_GATE.h,
    };
    const floor = { x: 600, y: FLOOR_Y, w: 680, h: 80 };

    // Light sources (behind geometry where appropriate).
    this.addGlow(ATTRACT_EXIT.x, FLOOR_Y - 40, 140 + exitBoost * 60, COLORS.ember, 0.28 + exitBoost * 0.25, 1.35, 2);
    this.addGlow(ATTRACT_EXIT.x, FLOOR_Y - 38, 48 + exitBoost * 26, 0xfff0d2, 0.55 + exitBoost * 0.25, 1.5, 2);
    if (plateOn) {
      this.addGlow(ATTRACT_PLATE.x, FLOOR_Y - 2, 66, COLORS.channel[0], 0.34, 0.46);
    } else {
      this.addGlow(ATTRACT_PLATE.x, FLOOR_Y - 2, 48, COLORS.channel[0], 0.12, 0.46);
    }
    const gateH = (1 - gate.open) * gate.h;
    if (gateH > 4) {
      this.addGlow(ATTRACT_GATE.x, gate.y + gateH * 0.55, 64, COLORS.channel[0], 0.24 * (1 - gate.open), 1.5);
    }
    if (echoVisible) {
      this.addGlow(956, STAND_Y + 20, 52, COLORS.echo, 0.27 * echoAlpha, 1.2);
    }
    if (gold.alpha > 0.02) {
      this.addGlow(gold.pose.x + 14, gold.pose.y + 21, 56, 0xf4b860, 0.26 * gold.alpha, 1.35);
    }
    this.addGlow(820, FLOOR_Y + 10, 150, theme.bloom, 0.1, 0.3);

    // Stage geometry.
    drawSolid(this.gWorld, floor, theme);
    drawGate(this.gWorld, gate, COLORS.channel[0], this.clock);
    drawPlate(this.gWorld, plate, COLORS.channel[0], this.clock);
    drawExit(this.gWorld, ATTRACT_EXIT, this.clock, exitBoost);

    // Inhabitants.
    if (echoVisible && echoAlpha > 0.01) {
      const echoPose: EchoPose = {
        id: 1,
        slot: 0,
        x: 942,
        y: STAND_Y,
        vx: 0,
        vy: 0,
        grounded: true,
        facing: 1,
        finished: true,
        hidden: false,
      };
      drawEcho(this.gActors, echoPose, this.clock, echoAlpha);
    }
    if (gold.alpha > 0.02) {
      drawPlayer(this.gActors, gold.pose, this.clock, 1, gold.alpha);
    }
    this.drawRipples();
  }

  // ---------------------------------------------------------------- level draw

  private renderLevel(_dt: number): void {
    const sim = this.sim;
    const level = this.level;
    if (!sim || !level) return;
    const time = this.clock;
    const theme = this.theme;
    const boost = clamp(this.completeGlowT * 1.6, 0, 1);

    this.resetGlowFrame();
    this.gBack.clear();
    this.gWorld.clear();
    this.gActors.clear();
    this.gFront.clear();
    this.placeExitFlare(level.exit.x, level.exit.y - 40, boost);

    // Printed tracks under moving platforms.
    for (const plat of sim.platforms) {
      const color = plat.def.kind === 'osc' ? COLORS.ember : COLORS.channel[(plat.def.channel ?? 0) % 4];
      drawPlatformGuide(this.gBack, plat.def, color, time);
    }

    // Halo behind the exit arch.
    this.addGlow(level.exit.x, level.exit.y - 38, 138 + boost * 70, COLORS.ember, 0.25 + boost * 0.24, 1.35, 2);
    this.addGlow(level.exit.x, level.exit.y - 38, 44 + boost * 26, 0xfff1d6, 0.52 + boost * 0.3, 1.5, 2);

    // Hazard warmth.
    level.hazards.forEach((h, i) => {
      this.addGlow(h.x + h.w / 2, h.y + h.h, h.w * 0.55, COLORS.hazard, 0.14 + 0.03 * Math.sin(time * 2 + i), 0.36);
    });

    // Plates.
    for (const plate of sim.plates) {
      const color = COLORS.channel[plate.channel % 4];
      this.addGlow(plate.x + plate.w / 2, plate.y + plate.h / 2, plate.active ? 64 : 42, color, plate.active ? 0.33 : 0.1, 0.5);
    }
    // Relays.
    for (const relay of sim.relays) {
      const color = COLORS.channel[relay.channel % 4];
      const cx = relay.x + relay.w / 2;
      const cy = relay.y + 18;
      this.addGlow(cx, cy, relay.on ? 42 + 5 * Math.sin(time * 3.2 + relay.index) : 28, color, relay.on ? 0.36 : 0.1);
    }
    // Gates.
    for (const gate of sim.gates) {
      const color = COLORS.channel[gate.channel % 4];
      const cx = gate.x + gate.w / 2;
      const visH = (1 - gate.open) * gate.h;
      if (visH > 4) {
        this.addGlow(cx, gate.y + visH * 0.55, 62, color, 0.22 * (1 - gate.open) + 0.05, 1.55);
      }
      if (gate.target) {
        this.addGlow(cx, gate.y - 8, 34, color, 0.4);
      }
    }
    // Platforms.
    for (const plat of sim.platforms) {
      const osc = plat.def.kind === 'osc';
      const color = osc ? COLORS.ember : COLORS.channel[(plat.def.channel ?? 0) % 4];
      const powered = osc || sim.channels[plat.def.channel ?? 0] === !(plat.def.invert ?? false);
      this.addGlow(
        plat.x + plat.w / 2,
        plat.y + plat.h / 2,
        Math.max(58, plat.w * 0.46),
        color,
        (osc ? 0.17 : powered ? 0.26 : 0.09) * (0.88 + 0.12 * Math.sin(time * 2.6)),
        0.55,
      );
    }
    // Crates: reliquary cores.
    for (const crate of sim.crates) {
      const pulse = 0.72 + 0.28 * Math.sin(time * 3.2 + crate.index * 2.1);
      this.addGlow(crate.x + crate.w / 2, crate.y + crate.h / 2 + 1, 30, COLORS.ember, 0.22 + 0.1 * pulse);
    }

    // Echoes.
    const dyingT = sim.phase === 'dying' ? sim.deathTimer : 0;
    for (const pose of sim.echoPoses) {
      if (pose.hidden) continue;
      const cx = pose.x + PLAYER.w / 2;
      const cy = pose.y + PLAYER.h / 2;
      if (pose.finished) {
        this.addGlow(cx, cy, 50, COLORS.echo, 0.27 + 0.05 * Math.sin(time * 2 + pose.slot), 1.2);
        this.addGlow(cx, pose.y + PLAYER.h + 1, 34, COLORS.echo, 0.18, 0.34);
      } else {
        this.addGlow(cx, cy, 44, COLORS.echo, 0.22, 1.2);
      }
    }
    // Player.
    const playerAlpha =
      sim.phase === 'dying' ? clamp(1 - (dyingT - 6) / 22, 0, 1) : 1;
    if (playerAlpha > 0.02) {
      this.addGlow(sim.player.x + PLAYER.w / 2, sim.player.y + PLAYER.h / 2, 58, 0xffc56e, 0.25 * playerAlpha, 1.35);
    }

    // Solids.
    for (const solid of level.solids) drawSolid(this.gWorld, solid, theme);

    // Crystalline breach strips.
    level.hazards.forEach((h, i) => drawHazard(this.gWorld, h, time, i + 1));

    // Moving architecture.
    for (const plat of sim.platforms) {
      const osc = plat.def.kind === 'osc';
      const color = osc ? COLORS.ember : COLORS.channel[(plat.def.channel ?? 0) % 4];
      const powered = osc || sim.channels[plat.def.channel ?? 0] === !(plat.def.invert ?? false);
      drawPlatform(this.gWorld, plat, theme, color, powered, time);
    }

    for (const plate of sim.plates) drawPlate(this.gWorld, plate, COLORS.channel[plate.channel % 4], time);
    for (const relay of sim.relays) drawRelay(this.gWorld, relay, COLORS.channel[relay.channel % 4], time);
    drawExit(this.gWorld, level.exit, time, boost);
    for (const gate of sim.gates) drawGate(this.gWorld, gate, COLORS.channel[gate.channel % 4], time);
    for (const crate of sim.crates) drawCrate(this.gWorld, crate, time);

    // Echoes and spectral afterimages.
    for (const pose of sim.echoPoses) {
      if (pose.hidden) continue;
      const echo = sim.echoes[pose.slot];
      if (echo && !pose.finished) {
        const idx = clamp(sim.tick, 0, echo.trajectory.length - 1);
        const ghosts: Array<[number, number]> = [
          [4, 0.2],
          [8, 0.12],
          [12, 0.06],
        ];
        for (const [back, alpha] of ghosts) {
          const gi = idx - back;
          if (gi < 0 || gi >= echo.trajectory.length) continue;
          const s = echo.trajectory[gi];
          drawEcho(
            this.gActors,
            { ...s, id: echo.id, slot: pose.slot, finished: false, hidden: false },
            time,
            alpha,
          );
        }
      }
      const pulse = pose.finished ? 1 : 0.84 + 0.06 * Math.sin(time * 5 + pose.slot * 1.3);
      drawEcho(this.gActors, pose, time, pulse);
    }

    // Living player.
    if (playerAlpha > 0.02 && sim.phase !== 'complete') {
      const p = sim.player;
      if (Math.abs(p.vx) > 160) {
        const ghost: TrajectorySample = {
          x: p.x - (p.vx * DT) * 3.4,
          y: p.y - (p.vy * DT) * 2.2,
          vx: p.vx,
          vy: p.vy,
          grounded: p.grounded,
          facing: p.facing,
        };
        drawPlayer(this.gActors, ghost, time, 1, 0.14 * playerAlpha);
      }
      drawPlayer(this.gActors, p, time, 1, playerAlpha);
    } else if (sim.phase === 'complete') {
      // At the threshold the traveler dissolves into the light.
      const fade = clamp(1 - boost * 0.9, 0.05, 1);
      const p = sim.player;
      drawPlayer(this.gActors, p, time, 1, fade);
    }

    this.drawRipples();
  }

  // ------------------------------------------------------------ sim reactions

  private doFlash(color: number, alpha: number): void {
    const a = alpha * (this.settings.reducedMotion ? 0.4 : 1);
    this.flash.setFillStyle(color, 1);
    this.flash.setAlpha(a);
    this.tweens.killTweensOf(this.flash);
    this.tweens.add({ targets: this.flash, alpha: 0, duration: 340, ease: 'Quad.easeOut' });
  }

  private doShake(duration: number, intensity: number): void {
    if (!this.settings.screenShake || this.settings.reducedMotion) return;
    this.cameras.main.shake(duration, intensity);
  }

  private handleSimEvents(events: SimEvent[]): void {
    if (events.length === 0) return;
    const sim = this.sim;
    const theme = this.theme;
    let completed: LevelStats | null = null;

    for (const e of events) {
      switch (e.type) {
        case 'jump':
          this.addBurst(e.x, e.y + 1, {
            count: 4,
            colors: [theme.slabRim, theme.mote, COLORS.ember],
            speed: [18, 72],
            angle: [Math.PI * 1.08, Math.PI * 1.92],
            life: [0.2, 0.42],
            size: [4, 9],
            alpha: 0.5,
            gravity: -22,
          });
          break;
        case 'land': {
          const force = 'force' in e ? e.force : 0.3;
          this.addBurst(e.x, e.y + 1, {
            count: 5 + Math.round(force * 9),
            colors: [theme.slabRim, theme.mote, theme.accentHex],
            speed: [26, 96 + force * 40],
            angle: [Math.PI * 1.05, Math.PI * 1.95],
            life: [0.24, 0.52],
            size: [4, 10],
            alpha: 0.56,
            gravity: -10,
          });
          if (force > 0.42) this.doShake(70, 0.0012 + force * 0.0022);
          break;
        }
        case 'step':
          this.addBurst(e.x - e.facing * 4, e.y + 1, {
            count: 1,
            colors: [theme.slabRim, theme.mote],
            speed: [8, 26],
            angle: [Math.PI * 1.15, Math.PI * 1.85],
            life: [0.18, 0.36],
            size: [3, 7],
            alpha: 0.34,
            gravity: -10,
          });
          break;
        case 'plateOn': {
          const color = COLORS.channel[e.channel % 4];
          this.addRipple(e.x, e.y, color, { r0: 10, r1: 86, dur: 0.56, width: 2.3, flatten: 0.4 });
          this.addBurst(e.x, e.y - 3, {
            count: 10,
            colors: [color, 0xfff5e2],
            speed: [28, 112],
            angle: [Math.PI * 1.08, Math.PI * 1.92],
            life: [0.28, 0.6],
            size: [5, 11],
            alpha: 0.85,
            gravity: -45,
          });
          break;
        }
        case 'plateOff': {
          const color = COLORS.channel[e.channel % 4];
          this.addRipple(e.x, e.y, color, { r0: 6, r1: 40, dur: 0.34, width: 1.5, flatten: 0.4 });
          break;
        }
        case 'relayOn': {
          const color = COLORS.channel[e.channel % 4];
          this.addRipple(e.x, e.y, color, { r0: 6, r1: 58, dur: 0.55, width: 2, flatten: 0.9 });
          this.addBurst(e.x, e.y, {
            count: 12,
            colors: [color, 0xfff5e2],
            speed: [24, 96],
            life: [0.3, 0.62],
            size: [5, 11],
            alpha: 0.85,
            gravity: -20,
          });
          break;
        }
        case 'relayOff':
          this.addRipple(e.x, e.y, COLORS.channel[e.channel % 4], {
            r0: 4,
            r1: 30,
            dur: 0.3,
            width: 1.4,
            flatten: 0.9,
          });
          break;
        case 'gateOpen': {
          const g = sim?.gates[e.index];
          const color = COLORS.channel[e.channel % 4];
          const topY = g ? g.y - 8 : e.y - 120;
          this.addRipple(e.x, topY, color, { r0: 6, r1: 64, dur: 0.55, width: 2, flatten: 0.8 });
          this.addBurst(e.x, topY, {
            count: 16,
            colors: [color, 0xfff5e2, 0xffffff],
            speed: [26, 130],
            angle: [0, Math.PI * 2],
            life: [0.35, 0.75],
            size: [5, 12],
            alpha: 0.85,
            drag: 1.8,
          });
          if (g) {
            this.addBurst(e.x, g.y + g.h - 4, {
              count: 7,
              colors: [color, 0xfff5e2],
              speed: [20, 80],
              angle: [Math.PI * 1.1, Math.PI * 1.9],
              life: [0.3, 0.55],
              size: [4, 9],
              alpha: 0.65,
              gravity: -30,
            });
          }
          break;
        }
        case 'gateClose': {
          const g = sim?.gates[e.index];
          if (g) {
            this.addRipple(e.x, g.y - 8, COLORS.channel[e.channel % 4], {
              r0: 4,
              r1: 34,
              dur: 0.34,
              width: 1.5,
              flatten: 0.8,
            });
          }
          break;
        }
        case 'fold': {
          const gold = COLORS.ember;
          const cyan = COLORS.echo;
          this.addRipple(e.x, e.y, gold, { r0: 12, r1: 114, dur: 0.62, width: 2.5, flatten: 0.85 });
          this.addRipple(e.x, e.y, cyan, { r0: 4, r1: 88, dur: 0.74, width: 2, flatten: 0.85 });
          this.addRipple(e.x, e.y + 20, gold, { r0: 8, r1: 72, dur: 0.56, width: 2, flatten: 0.38 });
          this.addBurst(e.x, e.y, {
            count: 32,
            colors: [COLORS.ember, COLORS.emberBright, COLORS.echo, COLORS.echoBright, 0xffffff],
            speed: [58, 236],
            life: [0.38, 0.9],
            size: [6, 15],
            alpha: 0.95,
            drag: 2.1,
            gravity: -30,
          });
          this.doFlash(0xffe7b8, 0.2);
          this.doShake(90, 0.0032);
          break;
        }
        case 'clear': {
          if (!sim) break;
          const x = sim.player.x + PLAYER.w / 2;
          const y = sim.player.y + PLAYER.h / 2;
          this.addRipple(x, y, COLORS.echo, { r0: 8, r1: 96, dur: 0.62, width: 2.2, flatten: 0.85 });
          this.addBurst(x, y, {
            count: 18,
            colors: [COLORS.echo, COLORS.echoBright, 0xfff2dc],
            speed: [40, 170],
            life: [0.35, 0.75],
            size: [5, 12],
            alpha: 0.85,
            drag: 2,
          });
          this.doFlash(0xaeeaf2, 0.09);
          break;
        }
        case 'death': {
          const colors =
            e.cause === 'void'
              ? [COLORS.echo, COLORS.echoBright, 0xfff2dc]
              : [COLORS.hazard, COLORS.hazardBright, COLORS.ember, 0xfff0d2];
          this.addBurst(e.x, e.y, {
            count: 28,
            colors,
            speed: [48, 238],
            life: [0.4, 0.9],
            size: [6, 15],
            alpha: 0.95,
            drag: 2.2,
            gravity: 120,
          });
          this.addRipple(e.x, e.y, e.cause === 'void' ? COLORS.echo : COLORS.hazard, {
            r0: 10,
            r1: 124,
            dur: 0.65,
            width: 2.6,
            flatten: 0.86,
          });
          this.doFlash(e.cause === 'void' ? 0x9fe4ee : 0xff9e7c, 0.18);
          this.doShake(150, 0.0065);
          break;
        }
        case 'respawn': {
          if (!sim) break;
          const x = sim.player.x + PLAYER.w / 2;
          const y = sim.player.y + PLAYER.h / 2;
          const colors =
            e.cause === 'fold'
              ? [COLORS.emberBright, COLORS.echoBright, 0xffffff]
              : [COLORS.ember, COLORS.emberBright, 0xfff3df];
          this.addRipple(x, y, e.cause === 'fold' ? COLORS.echo : COLORS.ember, {
            r0: 5,
            r1: 48,
            dur: 0.46,
            width: 1.9,
            flatten: 0.86,
          });
          this.addBurst(x, y, {
            count: 9,
            colors,
            speed: [24, 96],
            angle: [0, Math.PI * 2],
            life: [0.28, 0.58],
            size: [4, 10],
            alpha: 0.8,
            drag: 2,
          });
          break;
        }
        case 'echoSettle':
          this.addRipple(e.x, e.y, COLORS.echo, { r0: 6, r1: 58, dur: 0.72, width: 2, flatten: 0.9 });
          this.addBurst(e.x, e.y, {
            count: 9,
            colors: [COLORS.echo, COLORS.echoBright, 0xffffff],
            speed: [20, 84],
            life: [0.35, 0.72],
            size: [5, 11],
            alpha: 0.8,
            drag: 2,
            gravity: -18,
          });
          break;
        case 'push':
          this.addBurst(e.x, e.y + 21, {
            count: 2,
            colors: [theme.slabRim, theme.mote],
            speed: [10, 44],
            angle: [Math.PI * 0.15, Math.PI * 0.85],
            life: [0.22, 0.42],
            size: [3, 8],
            alpha: 0.45,
            gravity: -10,
          });
          break;
        case 'complete': {
          const g = sim?.gates ?? [];
          void g;
          const lvl = this.level;
          const ex = lvl ? lvl.exit.x : e.x;
          const ey = lvl ? lvl.exit.y - 36 : e.y;
          completed = e.stats;
          this.addBurst(ex, ey, {
            count: 52,
            colors: [COLORS.ember, COLORS.emberBright, 0xfff6e4, 0xffffff],
            speed: [40, 250],
            life: [0.5, 1.25],
            size: [6, 16],
            alpha: 0.95,
            drag: 1.6,
            gravity: -34,
          });
          this.addRipple(ex, ey, COLORS.ember, { r0: 14, r1: 138, dur: 0.85, width: 2.8, flatten: 0.86 });
          this.addRipple(ex, FLOOR_Y - 3, COLORS.emberBright, {
            r0: 10,
            r1: 160,
            dur: 0.95,
            width: 2.6,
            flatten: 0.34,
          });
          this.addRipple(ex, ey, 0xffffff, { r0: 6, r1: 92, dur: 0.7, width: 1.8, flatten: 0.86 });
          this.doFlash(0xfff0d4, 0.3);
          this.doShake(120, 0.003);
          break;
        }
        case 'channel':
          break;
        default:
          break;
      }
    }

    this.bridge.onSimEvents(events);

    if (completed && !this.completeSent) {
      this.completeSent = true;
      this.completeGlowT = 0;
      this.bridge.onLevelComplete(completed);
    }
  }
}

export function createGame(bridge: SceneBridge): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game-mount',
    width: VIEW_W,
    height: VIEW_H,
    backgroundColor: '#04090c',
    banner: false,
    disableContextMenu: true,
    audio: { noAudio: true },
    render: {
      antialias: true,
      roundPixels: false,
      powerPreference: 'high-performance',
    },
    scale: {
      mode: Phaser.Scale.NONE,
      autoCenter: Phaser.Scale.NO_CENTER,
      width: VIEW_W,
      height: VIEW_H,
    },
    scene: [GameScene],
    callbacks: {
      preBoot: (game) => {
        game.registry.set('bridge', bridge);
      },
    },
  });
}
