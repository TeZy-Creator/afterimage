import { Simulation } from '../src/game/simulation';
import { EMPTY_INPUT, type InputFrame, type LevelDef, type SimEvent } from '../src/game/types';

export type Keys = { left?: boolean; right?: boolean; jump?: boolean };

export class Pilot {
  sim: Simulation;
  left = false;
  right = false;
  jump = false;
  private jumpQueued = false;
  allEvents: SimEvent[] = [];

  constructor(level: LevelDef) {
    this.sim = new Simulation(level);
  }

  private frame(extra?: Partial<InputFrame>): InputFrame {
    const f: InputFrame = {
      ...EMPTY_INPUT,
      left: this.left,
      right: this.right,
      jump: this.jump,
      jumpPressed: this.jumpQueued,
      ...extra,
    };
    this.jumpQueued = false;
    return f;
  }

  tick(extra?: Partial<InputFrame>): SimEvent[] {
    const ev = this.sim.step(this.frame(extra));
    this.allEvents.push(...ev);
    if (ev.some((e) => e.type === 'death')) {
      this.left = this.right = this.jump = false;
    }
    return ev;
  }

  ticks(n: number): SimEvent[] {
    let last: SimEvent[] = [];
    for (let i = 0; i < n; i++) last = this.tick();
    return last;
  }

  queueJump(): void {
    this.jumpQueued = true;
  }

  /** Hold keys until predicate is true or maxTicks elapse. */
  until(pred: (p: Pilot) => boolean, maxTicks = 600, keys?: Keys): boolean {
    if (keys) this.setKeys(keys);
    for (let i = 0; i < maxTicks; i++) {
      if (pred(this)) return true;
      if (this.sim.phase !== 'active') return pred(this);
      this.tick();
    }
    return pred(this);
  }

  setKeys(keys: Keys): void {
    if (keys.left !== undefined) this.left = keys.left;
    if (keys.right !== undefined) this.right = keys.right;
    if (keys.jump !== undefined) this.jump = keys.jump;
  }

  stop(): void {
    this.left = this.right = this.jump = false;
  }

  /** Hold jump (and optional direction) for N ticks after queueing a jump. */
  jumpFor(n: number, keys: Keys = {}): void {
    this.setKeys({ ...keys, jump: true });
    this.queueJump();
    this.ticks(n);
    this.jump = false;
  }

  fold(): SimEvent[] {
    this.stop();
    return this.tick({ fold: true });
  }

  report(label = ''): void {
    const p = this.sim.player;
    console.log(
      `${label} phase=${this.sim.phase} tick=${this.sim.tick} total=${this.sim.elapsed.toFixed(2)} x=${p.x.toFixed(1)} y=${p.y.toFixed(1)} vx=${p.vx.toFixed(0)} grounded=${p.grounded} folds=${this.sim.folds} deaths=${this.sim.deaths} echoes=${this.sim.echoes.length}`,
    );
  }
}
