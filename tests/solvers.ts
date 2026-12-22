import { getLevel } from '../src/game/levels';
import type { LevelDef } from '../src/game/types';
import { Pilot } from './bot';

// ---------------------------------------------------------------- input helpers

/** Release every key and wait for the player to settle on the ground. */
export function settle(p: Pilot): void {
  p.setKeys({ left: false, right: false, jump: false });
  p.until((q) => q.sim.player.grounded && Math.abs(q.sim.player.vx) < 1.5, 60, {
    left: false,
    right: false,
    jump: false,
  });
}

/** Hold right until the player's left edge reaches xTarget (or the run ends). */
export function runRight(p: Pilot, xTarget: number, maxTicks = 900): void {
  p.until((q) => q.sim.player.x >= xTarget || q.sim.phase !== 'active', maxTicks, {
    right: true,
    left: false,
    jump: false,
  });
}

/** Full held jump to the right, from a standstill or a run, until landing. */
export function jumpRight(p: Pilot, maxTicks = 100): void {
  p.setKeys({ right: true, left: false, jump: true });
  p.queueJump();
  p.tick();
  p.until((q) => q.sim.player.grounded || q.sim.phase !== 'active', maxTicks, {
    right: true,
    left: false,
    jump: true,
  });
  p.setKeys({ jump: false });
}

// ---------------------------------------------------------------- level solvers

/** I — First Light: fold on the only plate, walk through the open veil. */
export function solveL1(): Pilot {
  const p = new Pilot(getLevel(1));
  runRight(p, 500);
  settle(p);
  p.fold();
  p.until((q) => q.sim.phase !== 'active', 1200, { right: true, jump: false });
  return p;
}

/** II — Small Hours: leap onto the high shelf, wake the relay, fold on the far plate. */
export function solveL2(): Pilot {
  const p = new Pilot(getLevel(2));
  // Run up from spawn and launch before the shelf's underside can clip the jump.
  runRight(p, 96, 40);
  p.queueJump();
  p.setKeys({ right: true, jump: true });
  p.tick();
  p.until((q) => (q.sim.player.grounded && q.sim.player.y < 500) || q.sim.phase !== 'active', 90, {
    right: true,
    jump: true,
  });
  p.setKeys({ jump: false });
  runRight(p, 786, 600);
  settle(p);
  p.fold();
  p.until((q) => q.sim.phase !== 'active', 1400, { right: true, jump: false });
  return p;
}

/** III — The Weight of Things: echo holds the first plate, push the reliquary onto the second. */
export function solveL3(): Pilot {
  const p = new Pilot(getLevel(3));
  runRight(p, 410);
  settle(p);
  p.fold();

  runRight(p, 880, 900);
  p.until((q) => q.sim.crates[0].x >= 906 || q.sim.phase !== 'active', 200, {
    right: true,
    jump: false,
  });
  p.until((q) => q.sim.player.grounded && q.sim.player.vx < 1, 30, { right: false, jump: false });
  jumpRight(p, 100);
  p.until((q) => q.sim.phase !== 'active', 900, { right: true, jump: false });
  return p;
}

function l4Attempt(p: Pilot, foldAtPlate: boolean): void {
  const sim = p.sim;
  const slab = (): { x: number; dx: number } => sim.platforms[0];
  runRight(p, 386, 300);
  settle(p);
  // Wait for the turning slab's left extreme, then board while it drifts right.
  p.until((q) => slab().x <= 433 && slab().dx >= 0, 400, { left: false, right: false, jump: false });
  p.setKeys({ right: true, jump: true });
  p.queueJump();
  p.tick();
  p.until((q) => q.sim.player.grounded || q.sim.phase !== 'active', 90, { right: true, jump: true });
  p.setKeys({ right: false, jump: false });
  // Ride to the far end, then leap onto the floor beyond the shards.
  p.until((q) => slab().x >= 688 || q.sim.phase !== 'active', 300, {
    right: false,
    left: false,
    jump: false,
  });
  p.setKeys({ right: true, jump: true });
  p.queueJump();
  p.tick();
  p.until((q) => q.sim.player.grounded || q.sim.phase !== 'active', 100, { right: true, jump: true });
  p.setKeys({ jump: false, right: false });
  settle(p);
  if (foldAtPlate) {
    if (p.sim.player.x < 902) {
      runRight(p, 904, 60);
      settle(p);
    }
    p.fold();
  } else {
    p.until((q) => q.sim.phase !== 'active', 900, { right: true, jump: false });
  }
}

/** IV — Turning Hours: ride the oscillating slab twice, echo keeps the far plate. */
export function solveL4(): Pilot {
  const p = new Pilot(getLevel(4));
  l4Attempt(p, true);
  l4Attempt(p, false);
  return p;
}

function l5Cross(p: Pilot, targetX: number): void {
  runRight(p, 528, 600);
  settle(p);
  // Wait for the channel-driven bridge to slide across the dark.
  p.until((q) => q.sim.platforms[0].x <= 558 || q.sim.phase !== 'active', 400, {
    right: false,
    left: false,
    jump: false,
  });
  p.until((q) => q.sim.player.x >= targetX || q.sim.phase !== 'active', 700, {
    right: true,
    left: false,
    jump: false,
  });
  settle(p);
}

/** V — Signal Bridge: one echo weighs down the bridge plate, the next holds the exit plate. */
export function solveL5(): Pilot {
  const p = new Pilot(getLevel(5));
  runRight(p, 280, 400);
  settle(p);
  p.fold();
  l5Cross(p, 966);
  p.fold();
  l5Cross(p, 1120);
  p.until((q) => q.sim.phase !== 'active', 900, { right: true, jump: false });
  return p;
}

function l6PushAndHop(p: Pilot): void {
  // Shove the reliquary onto the first plate until it jams against the stone.
  runRight(p, 290, 300);
  p.until((q) => q.sim.crates[0].x >= 324 || q.sim.phase !== 'active', 120, {
    right: true,
    jump: false,
  });
  // Hop over reliquary and stone.
  p.queueJump();
  p.setKeys({ right: true, jump: true });
  p.tick();
  p.until((q) => (q.sim.player.grounded && q.sim.player.x > 400) || q.sim.phase !== 'active', 90, {
    right: true,
    jump: true,
  });
  p.setKeys({ jump: false });
}

/** VI — Counterweight: crate covers the first veil, two echoes keep the other two. */
export function solveL6(): Pilot {
  const p = new Pilot(getLevel(6));
  l6PushAndHop(p);
  runRight(p, 604, 600);
  settle(p);
  p.fold();

  l6PushAndHop(p);
  p.until((q) => q.sim.player.x >= 884 || q.sim.phase !== 'active', 900, {
    right: true,
    left: false,
    jump: false,
  });
  settle(p);
  p.fold();

  l6PushAndHop(p);
  p.until((q) => q.sim.phase !== 'active', 1400, { right: true, jump: false });
  return p;
}

function l7HopHazard(p: Pilot): void {
  runRight(p, 204, 300);
  settle(p);
  jumpRight(p, 80);
}

function l7CrossBreach(p: Pilot, objective: 'fold' | 'exit'): void {
  const sim = p.sim;
  const slab = (): { x: number; dx: number } => sim.platforms[0];
  runRight(p, 696, 900);
  settle(p);
  // Board the slab at its left extreme.
  p.until((q) => slab().x <= 774 && slab().dx >= 0, 500, { left: false, right: false, jump: false });
  p.setKeys({ right: true, jump: true });
  p.queueJump();
  p.tick();
  p.until((q) => q.sim.player.grounded || q.sim.phase !== 'active', 90, { right: true, jump: true });
  p.setKeys({ right: false, jump: false });
  // Ride to the right extreme, leap straight up, then lean right at the apex.
  p.until((q) => slab().x >= 886 || q.sim.phase !== 'active', 400, {
    right: false,
    left: false,
    jump: false,
  });
  p.setKeys({ right: false, jump: true });
  p.queueJump();
  p.tick();
  p.until((q) => q.sim.player.vy >= 0 || q.sim.phase !== 'active', 40, {
    right: false,
    jump: true,
  });
  p.until((q) => q.sim.player.grounded || q.sim.phase !== 'active', 80, { right: true, jump: true });
  p.setKeys({ jump: false, right: false });
  settle(p);
  if (objective === 'fold') {
    if (p.sim.player.x < 1058) {
      runRight(p, 1060, 80);
      settle(p);
    }
    p.fold();
  } else {
    p.until((q) => q.sim.phase !== 'active', 800, { right: true, jump: false });
  }
}

/** VII — Triangulation: three plates, three witnesses, one turning slab over the breach. */
export function solveL7(): Pilot {
  const p = new Pilot(getLevel(7));
  runRight(p, 140, 300);
  settle(p);
  p.fold();

  l7HopHazard(p);
  runRight(p, 510, 600);
  settle(p);
  p.fold();

  l7HopHazard(p);
  l7CrossBreach(p, 'fold');

  l7HopHazard(p);
  l7CrossBreach(p, 'exit');
  return p;
}

function hopOnto(p: Pilot, left: number): void {
  p.setKeys({ right: true, jump: true });
  p.queueJump();
  p.until((q) => !q.sim.player.grounded || q.sim.phase !== 'active', 8, { right: true, jump: true });
  p.until((q) => q.sim.player.x + 14 >= left + 34 || q.sim.phase !== 'active', 60, {
    right: true,
    jump: true,
  });
  p.setKeys({ right: false });
  p.until((q) => q.sim.player.grounded || q.sim.phase !== 'active', 100, {
    right: false,
    jump: true,
  });
  p.setKeys({ jump: false });
}

/** VIII — Afterimage: four plates, a bridge channel, and a staircase to the last light. */
export function solveL8(): Pilot {
  const pilot = new Pilot(getLevel(8));
  const sim = pilot.sim;
  const bridgeX = (): number => sim.platforms[0].x;

  runRight(pilot, 118, 300);
  settle(pilot);
  pilot.fold();

  runRight(pilot, 302, 300);
  pilot.fold();

  runRight(pilot, 508, 300);
  pilot.fold();

  runRight(pilot, 572, 300);
  settle(pilot);
  pilot.until(() => bridgeX() <= 614, 400);
  runRight(pilot, 812, 200);
  settle(pilot);
  hopOnto(pilot, 880);
  hopOnto(pilot, 980);
  runRight(pilot, 1034, 100);
  pilot.fold();

  runRight(pilot, 572, 300);
  settle(pilot);
  pilot.until(() => bridgeX() <= 614, 400);
  pilot.until((q) => q.sim.phase !== 'active', 1500, { right: true, jump: false });
  return pilot;
}

export interface LevelSolver {
  level: LevelDef;
  solve: () => Pilot;
}

export const SOLVERS: LevelSolver[] = [
  { level: getLevel(1), solve: solveL1 },
  { level: getLevel(2), solve: solveL2 },
  { level: getLevel(3), solve: solveL3 },
  { level: getLevel(4), solve: solveL4 },
  { level: getLevel(5), solve: solveL5 },
  { level: getLevel(6), solve: solveL6 },
  { level: getLevel(7), solve: solveL7 },
  { level: getLevel(8), solve: solveL8 },
];
