import {
  CRATE_SIZE,
  DT,
  DYING_TICKS,
  GATE_SOLID_THRESHOLD,
  GATE_SPEED,
  PUSH_SPEED,
  PLAYER,
  TICK_RATE,
  VIEW_H,
  VIEW_W,
} from './constants';
import type {
  CrateState,
  EchoPose,
  EchoRecord,
  GateState,
  InputFrame,
  LevelDef,
  LevelStats,
  PlatformDef,
  PlatformState,
  PlayerState,
  PlateState,
  Rect,
  RelayState,
  SimEvent,
  SimPhase,
  TrajectorySample,
} from './types';

export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function approach(value: number, target: number, maxDelta: number): number {
  if (value < target) return Math.min(value + maxDelta, target);
  if (value > target) return Math.max(value - maxDelta, target);
  return value;
}

function oscAt(def: PlatformDef, tick: number): { x: number; y: number } {
  const period = def.period ?? 4.5;
  const phase = def.phase ?? 0;
  const p = 0.5 - 0.5 * Math.cos(2 * Math.PI * (tick * DT / period + phase));
  const d = def.distance * p;
  return {
    x: def.x + (def.axis === 'x' ? d : 0),
    y: def.y + (def.axis === 'y' ? d : 0),
  };
}

export interface RunSummaryInput {
  timeSec: number;
  folds: number;
  deaths: number;
  echoesAtEnd: number;
}

export function gradeFor(total: number): LevelStats['grade'] {
  if (total >= 900) return 'LUCID';
  if (total >= 750) return 'ATTUNED';
  if (total >= 600) return 'DRIFTING';
  return 'FRACTURED';
}

export function scoreRun(level: LevelDef, run: RunSummaryInput): LevelStats {
  const completion = 300;
  const parTime = Math.max(1, level.parTime);
  const timeFactor = clamp((2.2 * parTime - run.timeSec) / (1.2 * parTime), 0, 1);
  const timeScore = Math.round(300 * timeFactor);
  const attempts = run.folds + run.deaths;
  const precisionFactor =
    level.parEchoes === 0
      ? attempts === 0
        ? 1
        : 0
      : clamp(level.parEchoes / Math.max(1, attempts), 0, 1);
  const precisionScore = Math.round(250 * precisionFactor);
  const unbrokenScore = run.deaths === 0 ? 150 : 0;
  const total = completion + timeScore + precisionScore + unbrokenScore;
  return {
    levelId: level.id,
    timeSec: run.timeSec,
    folds: run.folds,
    deaths: run.deaths,
    echoesAtEnd: run.echoesAtEnd,
    completion,
    timeScore,
    precisionScore,
    unbrokenScore,
    total,
    grade: gradeFor(total),
    parEchoes: level.parEchoes,
    parTime: level.parTime,
  };
}

/**
 * Deterministic, fixed-step simulation for AFTERIMAGE.
 *
 * The living player is a full platformer body. Echoes are kinematic replays of
 * recorded per-tick pose trajectories. Echoes still press plates, toggle relays
 * and shove crates, so every timeline is a physical re-enactment rather than a
 * decorative animation.
 */
export class Simulation {
  readonly level: LevelDef;
  phase: SimPhase = 'active';

  /** Tick within the current attempt (0 at spawn, 1 after the first step). */
  tick = 0;
  /** Ticks spent in the current attempt. */
  runTicks = 0;
  /** Active chamber time across every attempt since load / last clear. */
  totalTicks = 0;
  deathTimer = 0;

  echoes: EchoRecord[] = [];
  nextEchoId = 1;
  folds = 0;
  deaths = 0;
  lastDrop = false;

  player: PlayerState;
  crates: CrateState[] = [];
  plates: PlateState[] = [];
  relays: RelayState[] = [];
  gates: GateState[] = [];
  platforms: PlatformState[] = [];
  channels: boolean[] = [];
  echoPoses: EchoPose[] = [];

  private crateSpawns: { x: number; y: number }[];
  private playerRelayTouch: boolean[] = [];
  private trajectory: TrajectorySample[] = [];
  private settledEchoIds = new Set<number>();
  private stepDistance = 0;
  private events: SimEvent[] = [];
  private lastHazardTip = 0;

  constructor(level: LevelDef) {
    this.level = level;
    this.player = this.makeSpawnPlayer();
    this.crateSpawns = level.crates.map((c) => ({ x: c.x, y: c.y }));
    this.resetAttempt();
    this.flushEvents();
  }

  // ---------------------------------------------------------------- public API

  step(input: InputFrame): SimEvent[] {
    if (this.phase === 'complete') return [];

    if (this.phase === 'dying') {
      this.deathTimer++;
      if (this.deathTimer >= DYING_TICKS) {
        this.commitTrajectory();
        this.resetAttempt();
        this.emit({ type: 'respawn', cause: 'death' });
      }
      return this.flushEvents();
    }

    if (input.clear) {
      this.clearAll();
      return this.flushEvents();
    }

    if (input.fold) {
      this.folds++;
      const previewId = this.nextEchoId;
      this.emit({
        type: 'fold',
        x: this.player.x + PLAYER.w / 2,
        y: this.player.y + PLAYER.h / 2,
        echoId: previewId,
      });
      this.commitTrajectory();
      this.resetAttempt();
      this.emit({ type: 'respawn', cause: 'fold' });
      return this.flushEvents();
    }

    this.tick++;
    this.runTicks++;
    this.totalTicks++;

    this.updatePlatforms();
    this.carryRiders();
    this.updateEchoPosesAndPushes();
    this.updateEchoRelays();
    this.updateCrates();
    this.updatePlayer(input);
    this.updatePlayerRelays();
    this.updatePlatesAndChannels();
    this.updateGates();
    this.checkEchoSettles();

    this.trajectory.push(this.samplePlayer());

    const finished = this.checkEndConditions();
    if (finished) return this.flushEvents();
    return this.flushEvents();
  }

  /** Wipe every echo and restart the chamber clock. */
  clearAll(): SimEvent[] {
    this.echoes = [];
    this.folds = 0;
    this.deaths = 0;
    this.totalTicks = 0;
    this.lastDrop = false;
    this.emit({ type: 'clear' });
    this.resetAttempt();
    this.emit({ type: 'respawn', cause: 'clear' });
    return this.flushEvents();
  }

  /** Abandon the current run without recording it (pause menu shortcut). */
  retryCurrent(): SimEvent[] {
    this.resetAttempt();
    this.emit({ type: 'respawn', cause: 'clear' });
    return this.flushEvents();
  }

  get elapsed(): number {
    return this.totalTicks / TICK_RATE;
  }

  get attemptTime(): number {
    return this.runTicks / TICK_RATE;
  }

  get playerRect(): Rect {
    return { x: this.player.x, y: this.player.y, w: PLAYER.w, h: PLAYER.h };
  }

  get exitRect(): Rect {
    return { x: this.level.exit.x - 25, y: this.level.exit.y - 68, w: 50, h: 68 };
  }

  currentStats(): LevelStats {
    return scoreRun(this.level, {
      timeSec: this.elapsed,
      folds: this.folds,
      deaths: this.deaths,
      echoesAtEnd: this.echoes.length,
    });
  }

  /** Last trajectory pose, useful for death presentation. */
  get lastSample(): TrajectorySample {
    return this.trajectory[this.trajectory.length - 1] ?? this.samplePlayer();
  }

  // ------------------------------------------------------------------ internals

  private emit(e: SimEvent): void {
    this.events.push(e);
  }

  private flushEvents(): SimEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  private makeSpawnPlayer(): PlayerState {
    const s = this.level.spawn;
    return {
      x: s.x,
      y: s.y,
      w: PLAYER.w,
      h: PLAYER.h,
      vx: 0,
      vy: 0,
      grounded: true,
      facing: 1,
      coyote: 0,
      jumpBuffer: 0,
      groundPlatform: -1,
      groundCrate: -1,
      jumping: false,
      pushing: 0,
    };
  }

  private resetAttempt(): void {
    this.phase = 'active';
    this.tick = 0;
    this.runTicks = 0;
    this.deathTimer = 0;
    this.player = this.makeSpawnPlayer();
    this.playerRelayTouch = this.level.relays.map(() => false);
    this.settledEchoIds.clear();
    this.stepDistance = 0;

    this.crates = this.crateSpawns.map((c, i) => ({
      index: i,
      x: c.x,
      y: c.y,
      w: CRATE_SIZE,
      h: CRATE_SIZE,
      vy: 0,
      grounded: true,
      groundPlatform: -1,
      pushCooldown: 0,
    }));

    this.plates = this.level.plates.map((p, i) => {
      const w = p.w ?? 68;
      return {
        index: i,
        channel: p.channel,
        x: p.x - w / 2,
        y: p.y - 12,
        w,
        h: 18,
        active: false,
      };
    });

    this.relays = this.level.relays.map((r, i) => ({
      index: i,
      channel: r.channel,
      x: r.x - 22,
      y: r.y - 70,
      w: 44,
      h: 70,
      on: false,
    }));

    this.gates = this.level.gates.map((g, i) => {
      const w = g.w ?? 26;
      return {
        index: i,
        channel: g.channel,
        x: g.x - w / 2,
        y: g.y,
        w,
        h: g.h,
        open: 0,
        solid: true,
        target: false,
      };
    });

    this.platforms = this.level.platforms.map((def, i) => {
      const start = def.kind === 'osc' ? oscAt(def, 0) : { x: def.x, y: def.y };
      return {
        index: i,
        def,
        x: start.x,
        y: start.y,
        w: def.w,
        h: def.h,
        dx: 0,
        dy: 0,
      };
    });

    this.channels = new Array(this.level.channelCount).fill(false);
    this.trajectory = [this.samplePlayer()];
    this.updateEchoPoses();
    // Initial sensors: plates are evaluated once so crates / echoes resting at
    // spawn register immediately, but gates remain shut until the first tick.
    this.updatePlatesAndChannels();
  }

  private commitTrajectory(): void {
    const id = this.nextEchoId++;
    const record: EchoRecord = {
      id,
      trajectory: this.trajectory.map((s) => ({ ...s })),
    };
    this.echoes.push(record);
    this.lastDrop = false;
    while (this.echoes.length > this.level.echoCapacity) {
      this.echoes.shift();
      this.lastDrop = true;
    }
  }

  private samplePlayer(): TrajectorySample {
    return {
      x: this.player.x,
      y: this.player.y,
      vx: this.player.vx,
      vy: this.player.vy,
      grounded: this.player.grounded,
      facing: this.player.facing,
    };
  }

  private updateEchoPoses(): void {
    this.echoPoses = this.echoes.map((echo, slot) => {
      const traj = echo.trajectory;
      const idx = clamp(this.tick, 0, traj.length - 1);
      const s = traj[idx];
      return {
        ...s,
        id: echo.id,
        slot,
        finished: this.tick >= traj.length,
        hidden: false,
      };
    });
  }

  private solidStaticRects(): Rect[] {
    const out: Rect[] = this.level.solids;
    for (const g of this.gates) {
      if (g.solid) out.push(g);
    }
    return out;
  }

  private platformRects(): Rect[] {
    return this.platforms;
  }

  private updatePlatforms(): void {
    for (const p of this.platforms) {
      const def = p.def;
      const prevX = p.x;
      const prevY = p.y;
      if (def.kind === 'osc') {
        const pos = oscAt(def, this.tick);
        p.x = pos.x;
        p.y = pos.y;
      } else {
        const ch = def.channel ?? 0;
        const powered = (this.channels[ch] ?? false) !== (def.invert ?? false);
        const startX = def.x;
        const startY = def.y;
        const endX = startX + (def.axis === 'x' ? def.distance : 0);
        const endY = startY + (def.axis === 'y' ? def.distance : 0);
        const targetX = powered ? endX : startX;
        const targetY = powered ? endY : startY;
        const maxStep = (def.speed ?? 120) * DT;
        p.x = approach(p.x, targetX, maxStep);
        p.y = approach(p.y, targetY, maxStep);
      }
      p.dx = p.x - prevX;
      p.dy = p.y - prevY;
    }
  }

  private carryRiders(): void {
    const p = this.player;
    if (p.groundPlatform >= 0) {
      const plat = this.platforms[p.groundPlatform];
      if (plat) {
        p.x += plat.dx;
        p.y += plat.dy;
        if (plat.dx !== 0) this.nudgeRiderOutOfWalls(p, plat.dx);
      }
    }
    for (const c of this.crates) {
      if (c.groundPlatform >= 0) {
        const plat = this.platforms[c.groundPlatform];
        if (plat) {
          c.x += plat.dx;
          c.y += plat.dy;
          if (plat.dx !== 0) this.nudgeRiderOutOfWalls(c, plat.dx);
        }
      }
    }
  }

  private nudgeRiderOutOfWalls(body: Rect, platDx: number): void {
    // Keep platform riders from being wedged into static solids. Only static
    // geometry is considered; gates and platforms resolve in normal physics.
    for (const s of this.level.solids) {
      if (!overlaps(body, s)) continue;
      if (platDx > 0) body.x = s.x - body.w;
      else if (platDx < 0) body.x = s.x + s.w;
    }
    body.x = clamp(body.x, 0, VIEW_W - body.w);
  }

  private updateEchoPosesAndPushes(): void {
    this.updateEchoPoses();
    // Echoes shove crates they walk into. A held (finished) echo has dx = 0.
    for (const pose of this.echoPoses) {
      const echo = this.echoes[pose.slot];
      const traj = echo.trajectory;
      const prevIdx = clamp(this.tick - 1, 0, traj.length - 1);
      const curIdx = clamp(this.tick, 0, traj.length - 1);
      const prev = traj[prevIdx];
      const cur = traj[curIdx];
      const dx = cur.x - prev.x;
      if (Math.abs(dx) < 0.0001) continue;
      const body: Rect = { x: cur.x, y: cur.y, w: PLAYER.w, h: PLAYER.h };
      const prevBody: Rect = { x: prev.x, y: prev.y, w: PLAYER.w, h: PLAYER.h };
      for (const c of this.crates) {
        if (cur.y + PLAYER.h <= c.y + 4 || cur.y >= c.y + c.h - 4) continue;
        if (dx > 0) {
          const wasBehind = prevBody.x + PLAYER.w <= c.x + 1.5;
          const nowInside = body.x + PLAYER.w > c.x + 0.05;
          if (!wasBehind || !nowInside) continue;
          const desired = Math.min(dx, body.x + PLAYER.w - c.x);
          if (desired > 0.02 && this.tryMoveCrateX(c, desired)) {
            this.emitPush(c);
          }
        } else {
          const wasBehind = prevBody.x >= c.x + c.w - 1.5;
          const nowInside = body.x < c.x + c.w - 0.05;
          if (!wasBehind || !nowInside) continue;
          const desired = Math.min(-dx, c.x + c.w - body.x);
          if (desired > 0.02 && this.tryMoveCrateX(c, -desired)) {
            this.emitPush(c);
          }
        }
      }
    }
  }

  private emitPush(c: CrateState): void {
    if (c.pushCooldown <= 0) {
      this.emit({ type: 'push', x: c.x + c.w / 2, y: c.y + c.h / 2 });
    }
    c.pushCooldown = 14;
  }

  private updateEchoRelays(): void {
    if (this.relays.length === 0) return;
    for (const pose of this.echoPoses) {
      const echo = this.echoes[pose.slot];
      const traj = echo.trajectory;
      const prev = traj[clamp(this.tick - 1, 0, traj.length - 1)];
      const cur = traj[clamp(this.tick, 0, traj.length - 1)];
      const prevBody: Rect = { x: prev.x, y: prev.y, w: PLAYER.w, h: PLAYER.h };
      const curBody: Rect = { x: cur.x, y: cur.y, w: PLAYER.w, h: PLAYER.h };
      for (const r of this.relays) {
        const was = overlaps(prevBody, r);
        const now = overlaps(curBody, r);
        if (now && !was) this.toggleRelay(r);
      }
    }
  }

  private toggleRelay(r: RelayState): void {
    r.on = !r.on;
    this.emit({
      type: r.on ? 'relayOn' : 'relayOff',
      index: r.index,
      channel: r.channel,
      x: r.x + r.w / 2,
      y: r.y + r.h / 2,
    });
  }

  private updateCrates(): void {
    for (const c of this.crates) {
      if (c.pushCooldown > 0) c.pushCooldown--;
      c.vy = Math.min(c.vy + PLAYER.gravity * DT, PLAYER.maxFall);
      c.y += c.vy * DT;
      c.grounded = false;
      c.groundPlatform = -1;
      const blockers: { rect: Rect; plat: number }[] = [];
      for (const s of this.level.solids) blockers.push({ rect: s, plat: -1 });
      for (const g of this.gates) if (g.solid) blockers.push({ rect: g, plat: -1 });
      for (const p of this.platforms) blockers.push({ rect: p, plat: p.index });
      for (const other of this.crates) {
        if (other !== c) blockers.push({ rect: other, plat: -1 });
      }
      for (const b of blockers) {
        if (!overlaps(c, b.rect)) continue;
        if (c.vy >= 0) {
          c.y = b.rect.y - c.h;
          c.vy = 0;
          c.grounded = true;
          c.groundPlatform = b.plat;
        } else {
          c.y = b.rect.y + b.rect.h;
          c.vy = 0;
        }
      }
      c.x = clamp(c.x, 0, VIEW_W - c.w);
    }
  }

  private tryMoveCrateX(crate: CrateState, delta: number): boolean {
    const nx = crate.x + delta;
    if (nx < 0 || nx + crate.w > VIEW_W) return false;
    const candidate: Rect = { x: nx, y: crate.y, w: crate.w, h: crate.h };
    for (const s of this.level.solids) if (overlaps(candidate, s)) return false;
    for (const g of this.gates) if (g.solid && overlaps(candidate, g)) return false;
    for (const p of this.platforms) if (overlaps(candidate, p)) return false;
    for (const other of this.crates) {
      if (other !== crate && overlaps(candidate, other)) return false;
    }
    crate.x = nx;
    return true;
  }

  private updatePlayer(input: InputFrame): void {
    const p = this.player;
    const wasGrounded = p.grounded;

    // Horizontal intent.
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (dir !== 0) {
      p.facing = dir as 1 | -1;
      const accel = p.grounded ? PLAYER.accelGround : PLAYER.accelAir;
      p.vx = approach(p.vx, dir * PLAYER.speed, accel * DT);
    } else {
      const decel = p.grounded ? PLAYER.frictionGround : PLAYER.frictionAir;
      p.vx = approach(p.vx, 0, decel * DT);
    }

    // Jump buffering / coyote time.
    if (input.jumpPressed) p.jumpBuffer = PLAYER.bufferTicks;
    let jumped = false;
    if (p.jumpBuffer > 0 && (p.grounded || p.coyote > 0)) {
      p.vy = -PLAYER.jumpVel;
      p.grounded = false;
      p.coyote = 0;
      p.jumpBuffer = 0;
      p.groundPlatform = -1;
      p.groundCrate = -1;
      p.jumping = true;
      jumped = true;
      this.emit({ type: 'jump', x: p.x + p.w / 2, y: p.y + p.h, vx: p.vx });
    } else {
      if (p.jumpBuffer > 0) p.jumpBuffer--;
      if (!p.grounded && p.coyote > 0) p.coyote--;
    }

    // Gravity — rising while holding jump is floatier.
    let g: number = PLAYER.gravity;
    if (p.vy < 0) g = input.jump ? PLAYER.gravityRiseHeld : PLAYER.gravityRiseReleased;
    p.vy = Math.min(p.vy + g * DT, PLAYER.maxFall);
    if (p.pushing > 0) p.pushing--;

    // --- Horizontal motion and collision ---
    const dx = p.vx * DT;
    p.x += dx;
    if (p.x < 0) {
      p.x = 0;
      if (p.vx < 0) p.vx = 0;
    }
    if (p.x + p.w > VIEW_W) {
      p.x = VIEW_W - p.w;
      if (p.vx > 0) p.vx = 0;
    }

    const horizontalBlockers: Rect[] = [...this.level.solids];
    for (const gate of this.gates) if (gate.solid) horizontalBlockers.push(gate);
    for (const plat of this.platforms) horizontalBlockers.push(plat);
    for (const b of horizontalBlockers) {
      if (!overlaps(p, b)) continue;
      if (dx > 0.0001) p.x = b.x - p.w;
      else if (dx < -0.0001) p.x = b.x + b.w;
      else {
        // Carry introduced the overlap; resolve on the shallower side.
        const left = p.x + p.w - b.x;
        const right = b.x + b.w - p.x;
        if (left < right) p.x = b.x - p.w;
        else p.x = b.x + b.w;
      }
      p.vx = 0;
    }

    // Push crates (or be stopped by them).
    for (const c of this.crates) {
      if (!overlaps(p, c)) continue;
      if (p.vx > 0.0001 || (dx > 0.0001 && p.vx >= 0)) {
        const penetration = p.x + p.w - c.x;
        const step = Math.min(penetration, PUSH_SPEED * DT);
        if (c.grounded && step > 0 && this.tryMoveCrateX(c, step)) {
          p.pushing = 8;
          this.emitPush(c);
        }
        p.x = c.x - p.w;
      } else if (p.vx < -0.0001 || (dx < -0.0001 && p.vx <= 0)) {
        const penetration = c.x + c.w - p.x;
        const step = Math.min(penetration, PUSH_SPEED * DT);
        if (c.grounded && step > 0 && this.tryMoveCrateX(c, -step)) {
          p.pushing = 8;
          this.emitPush(c);
        }
        p.x = c.x + c.w;
      } else {
        const left = p.x + p.w - c.x;
        const right = c.x + c.w - p.x;
        if (left < right) p.x = c.x - p.w;
        else p.x = c.x + c.w;
        p.vx = 0;
      }
    }

    // --- Vertical motion and collision ---
    const fallSpeed = p.vy;
    p.y += p.vy * DT;
    p.grounded = false;
    p.groundPlatform = -1;
    p.groundCrate = -1;

    const verticalBlockers: { rect: Rect; plat: number; crate: number }[] = [];
    for (const s of this.level.solids) verticalBlockers.push({ rect: s, plat: -1, crate: -1 });
    for (const gate of this.gates) {
      if (gate.solid) verticalBlockers.push({ rect: gate, plat: -1, crate: -1 });
    }
    for (const plat of this.platforms) {
      verticalBlockers.push({ rect: plat, plat: plat.index, crate: -1 });
    }
    for (const c of this.crates) verticalBlockers.push({ rect: c, plat: -1, crate: c.index });

    for (const b of verticalBlockers) {
      if (!overlaps(p, b.rect)) continue;
      if (p.vy >= 0) {
        p.y = b.rect.y - p.h;
        p.vy = 0;
        p.grounded = true;
        p.groundPlatform = b.plat;
        p.groundCrate = b.crate;
        p.jumping = false;
      } else {
        p.y = b.rect.y + b.rect.h;
        p.vy = 0;
      }
    }

    if (jumped) {
      p.coyote = 0;
    } else if (p.grounded) {
      p.coyote = 0;
      if (!wasGrounded && fallSpeed > 210) {
        this.emit({
          type: 'land',
          x: p.x + p.w / 2,
          y: p.y + p.h,
          force: clamp(fallSpeed / PLAYER.maxFall, 0, 1),
        });
      }
    } else if (wasGrounded && p.vy >= 0) {
      p.coyote = PLAYER.coyoteTicks;
    }

    // Footstep cadence.
    if (p.grounded && Math.abs(p.vx) > 90) {
      this.stepDistance += Math.abs(p.vx) * DT;
      if (this.stepDistance >= 38) {
        this.stepDistance -= 38;
        this.emit({ type: 'step', x: p.x + p.w / 2, y: p.y + p.h, facing: p.facing });
      }
    }
  }

  private updatePlayerRelays(): void {
    const p = this.player;
    for (const r of this.relays) {
      const now = overlaps(p, r);
      if (now && !this.playerRelayTouch[r.index]) this.toggleRelay(r);
      this.playerRelayTouch[r.index] = now;
    }
  }

  private updatePlatesAndChannels(): void {
    const player = this.playerRect;
    for (const plate of this.plates) {
      let active = overlaps(player, plate);
      if (!active) {
        for (const c of this.crates) {
          if (overlaps(c, plate)) {
            active = true;
            break;
          }
        }
      }
      if (!active) {
        for (const e of this.echoPoses) {
          const body: Rect = { x: e.x, y: e.y, w: PLAYER.w, h: PLAYER.h };
          if (overlaps(body, plate)) {
            active = true;
            break;
          }
        }
      }
      if (active !== plate.active) {
        plate.active = active;
        this.emit({
          type: active ? 'plateOn' : 'plateOff',
          index: plate.index,
          channel: plate.channel,
          x: plate.x + plate.w / 2,
          y: plate.y + plate.h / 2,
        });
      }
    }

    const next = new Array<boolean>(this.level.channelCount).fill(false);
    for (const r of this.relays) {
      if (r.on && r.channel >= 0 && r.channel < next.length) next[r.channel] = true;
    }
    for (const plate of this.plates) {
      if (plate.active && plate.channel >= 0 && plate.channel < next.length) {
        next[plate.channel] = true;
      }
    }
    for (let i = 0; i < next.length; i++) {
      if (next[i] !== this.channels[i]) {
        this.channels[i] = next[i];
        this.emit({ type: 'channel', channel: i, active: next[i] });
      }
    }
  }

  private updateGates(): void {
    for (const g of this.gates) {
      const target = this.channels[g.channel] ?? false;
      if (target !== g.target) {
        g.target = target;
        this.emit({
          type: target ? 'gateOpen' : 'gateClose',
          index: g.index,
          channel: g.channel,
          x: g.x + g.w / 2,
          y: g.y + g.h / 2,
        });
      }
      let nextOpen = clamp(g.open + (target ? GATE_SPEED : -GATE_SPEED) * DT, 0, 1);
      if (!target && g.open >= GATE_SOLID_THRESHOLD && nextOpen < GATE_SOLID_THRESHOLD) {
        // Never close through the living player or a crate. Hold the veil at
        // its last intangible frame until the doorway is clear.
        if (this.gateIsBlocked(g)) {
          nextOpen = GATE_SOLID_THRESHOLD;
        }
      }
      g.open = nextOpen;
      g.solid = g.open < GATE_SOLID_THRESHOLD - 1e-6;
    }
  }

  private gateIsBlocked(g: GateState): boolean {
    const zone: Rect = { x: g.x - 1, y: g.y, w: g.w + 2, h: g.h };
    if (overlaps(this.playerRect, zone)) return true;
    for (const c of this.crates) {
      if (overlaps(c, zone)) return true;
    }
    return false;
  }

  private checkEchoSettles(): void {
    for (let slot = 0; slot < this.echoes.length; slot++) {
      const echo = this.echoes[slot];
      if (this.settledEchoIds.has(echo.id)) continue;
      const len = echo.trajectory.length;
      if (this.tick >= len) {
        this.settledEchoIds.add(echo.id);
        const pose = this.echoPoses[slot];
        this.emit({
          type: 'echoSettle',
          id: echo.id,
          slot,
          x: pose.x + PLAYER.w / 2,
          y: pose.y + PLAYER.h / 2,
        });
      }
    }
  }

  private checkEndConditions(): boolean {
    const p = this.player;
    const body: Rect = { x: p.x + 4, y: p.y + 5, w: p.w - 8, h: p.h - 5 };

    let hitHazard = false;
    for (const h of this.level.hazards) {
      if (overlaps(body, h)) {
        hitHazard = true;
        break;
      }
    }
    if (hitHazard || p.y > VIEW_H + 96) {
      this.phase = 'dying';
      this.deathTimer = 0;
      this.deaths++;
      this.emit({
        type: 'death',
        x: p.x + p.w / 2,
        y: p.y + p.h / 2,
        cause: hitHazard ? 'hazard' : 'void',
      });
      return true;
    }

    if (overlaps(p, this.exitRect)) {
      this.phase = 'complete';
      const stats = this.currentStats();
      this.emit({
        type: 'complete',
        x: p.x + p.w / 2,
        y: p.y + p.h / 2,
        stats,
      });
      return true;
    }
    return false;
  }
}
