/**
 * Deterministic simulation tests — no browser required.
 * Run with: npm run test:sim
 */
import { getLevel, LEVELS } from '../src/game/levels';
import { gradeFor, scoreRun, Simulation } from '../src/game/simulation';
import { loadProgress, mergeLevelRecord } from '../src/game/storage';
import { EMPTY_INPUT, type LevelDef, type SimEvent } from '../src/game/types';
import { SOLVERS } from './solvers';

let passed = 0;
let failed = 0;

function check(cond: boolean, label: string, detail = ''): void {
  if (cond) {
    passed++;
    console.log(`  ok   ${label}${detail ? ` — ${detail}` : ''}`);
  } else {
    failed++;
    console.error(`  FAIL ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

function section(title: string): void {
  console.log(`\n${title}`);
}

// ------------------------------------------------------------------ 1. data integrity

section('Chamber definitions');
check(LEVELS.length === 8, 'eight chambers exist');
check(
  LEVELS.every((l, i) => l.id === i + 1),
  'chamber ids are 1..8 in order',
);
check(
  LEVELS.every((l) => l.plates.length > 0 && l.exit.x > l.spawn.x && l.hints.length > 0 && l.parTime > 0),
  'every chamber has plates, hints, a forward exit and a par time',
);
check(
  LEVELS.every((l) => l.gates.every((g) => g.channel >= 0 && g.channel < l.channelCount)),
  'every gate targets a declared channel',
);
check(
  LEVELS.every((l) => l.plates.every((p) => p.channel >= 0 && p.channel < l.channelCount)),
  'every plate targets a declared channel',
);

// ------------------------------------------------------------------ 2. every chamber is solvable

section('Solvers — every chamber is cleared with par echoes, zero falls and a LUCID score');
for (const { level, solve } of SOLVERS) {
  const pilot = solve();
  const sim = pilot.sim;
  const stats = sim.currentStats();
  const ok =
    sim.phase === 'complete' &&
    stats.deaths === 0 &&
    stats.folds === level.parEchoes &&
    stats.echoesAtEnd === level.parEchoes &&
    stats.total === 1000 &&
    stats.grade === 'LUCID' &&
    stats.timeSec <= level.parTime;
  check(
    ok,
    `Chamber ${level.id} · ${level.name}`,
    ok
      ? `${stats.timeSec.toFixed(2)}s (par ${level.parTime}s) · folds ${stats.folds}/${level.parEchoes} · score ${stats.total} · ${stats.grade}`
      : `phase=${sim.phase} time=${stats.timeSec.toFixed(2)} folds=${stats.folds}/${level.parEchoes} deaths=${stats.deaths} echoes=${stats.echoesAtEnd} total=${stats.total}`,
  );
}

// ------------------------------------------------------------------ 3. determinism

section('Determinism');
{
  const a = SOLVERS[7].solve();
  const b = SOLVERS[7].solve();
  check(
    a.sim.elapsed === b.sim.elapsed && a.sim.totalTicks === b.sim.totalTicks,
    'two runs of Chamber 8 take the identical number of ticks',
    `${a.sim.totalTicks} ticks`,
  );
  check(
    JSON.stringify(a.allEvents) === JSON.stringify(b.allEvents),
    'two runs of Chamber 8 emit byte-identical event streams',
    `${a.allEvents.length} events`,
  );
  const c = SOLVERS[6].solve();
  const d = SOLVERS[6].solve();
  check(
    c.sim.elapsed === d.sim.elapsed && JSON.stringify(c.allEvents) === JSON.stringify(d.allEvents),
    'two runs of Chamber 7 emit identical event streams',
    `${c.allEvents.length} events`,
  );
}

// ------------------------------------------------------------------ 4. echo physics

section('Echoes are physical replays');
{
  // L1: fold on the plate → the echo keeps the plate pressed by itself.
  const sim = new Simulation(getLevel(1));
  const run = (n: number): SimEvent[] => {
    const out: SimEvent[] = [];
    for (let i = 0; i < n; i++) {
      const events = sim.step({ ...EMPTY_INPUT, right: true });
      out.push(...events);
      if (sim.phase !== 'active') break;
    }
    return out;
  };
  const settle = (): void => {
    for (let i = 0; i < 30 && Math.abs(sim.player.vx) > 1; i++) sim.step(EMPTY_INPUT);
  };
  run(120);
  settle();
  const foldEvents = sim.step({ ...EMPTY_INPUT, fold: true });
  check(foldEvents.some((e) => e.type === 'fold' && e.echoId === 1), 'folding records an echo with id 1');
  check(sim.echoes.length === 1 && sim.folds === 1 && sim.tick === 0, 'folding resets the attempt clock and keeps one echo');
  check(sim.player.x < 200, 'the living player respawns at the chamber entrance');
  check(sim.echoes[0].trajectory.length > 3, 'the echo stores a per-tick pose trajectory');

  // Attempt 2: stand still at spawn. The echo alone must reach and hold the plate.
  let plateHeldByEcho = false;
  let gateOpenedWhileIdle = false;
  for (let i = 0; i < 150; i++) {
    sim.step(EMPTY_INPUT);
    if (sim.channels[0] && sim.player.x < 200 && sim.plates[0].active) plateHeldByEcho = true;
    if (sim.gates[0].open > 0.99 && sim.player.x < 200) gateOpenedWhileIdle = true;
  }
  check(plateHeldByEcho, 'an echo finishing its trajectory keeps the plate pressed');
  check(gateOpenedWhileIdle, 'the gate stays open from echo weight while the player never moves');

  // Echo capacity: L1 holds two echoes, so a third fold drops the oldest.
  sim.step({ ...EMPTY_INPUT, fold: true });
  sim.step({ ...EMPTY_INPUT, fold: true });
  check(sim.echoes.length === 2, 'echo capacity is enforced (L1 cap 2)');
  check(sim.echoes.map((e) => e.id).join(',') === '2,3', 'oldest echo is dropped first', sim.echoes.map((e) => e.id).join(','));
  check(sim.lastDrop === true, 'dropping an echo sets lastDrop');

  // Clear timeline wipes echoes and the chamber clock.
  sim.step({ ...EMPTY_INPUT, clear: true });
  check(sim.echoes.length === 0 && sim.folds === 0 && sim.deaths === 0 && sim.totalTicks === 0, 'clear wipes echoes and clocks');
}

{
  // L2: the echo touches the relay while replaying, opening the first gate.
  const { solve } = SOLVERS[1];
  const pilot = solve();
  const relayOn = pilot.allEvents.filter((e) => e.type === 'relayOn');
  const relayOff = pilot.allEvents.filter((e) => e.type === 'relayOff');
  check(relayOn.length >= 2 && relayOff.length === 0, 'Chamber 2 relay is toggled on by both the live run and its echo', `${relayOn.length} relayOn, ${relayOff.length} relayOff`);
  const gateOpens = pilot.allEvents.filter((e): e is Extract<SimEvent, { channel: number }> => e.type === 'gateOpen');
  check(
    gateOpens.some((e) => e.channel === 0) && gateOpens.some((e) => e.channel === 1),
    'both Chamber 2 gates open during the solve',
    `${gateOpens.length} gateOpen events`,
  );
}

{
  // L6: the echo itself replays the crate push; crate rests on plate 0 on the final run.
  const { solve } = SOLVERS[5];
  const pilot = solve();
  const pushes = pilot.allEvents.filter((e) => e.type === 'push');
  check(pushes.length > 0, 'echoes emit crate push events while replaying', `${pushes.length} pushes`);
}

{
  // L8: bridge is driven by the channel-2 plate held by an echo.
  const { solve } = SOLVERS[7];
  const pilot = solve();
  const opens = pilot.allEvents
    .filter((e): e is Extract<SimEvent, { channel: number }> => e.type === 'gateOpen')
    .map((e) => e.channel);
  check([0, 1, 3].every((c) => opens.includes(c)), 'Chamber 8 opens its three gates across attempts', opens.join(','));
  const finalChannelEvents = pilot.allEvents.some((e) => e.type === 'plateOn' && e.channel === 2);
  check(finalChannelEvents, 'Chamber 8 channel 2 (bridge plate) is activated');
}

// ------------------------------------------------------------------ 5. hazards, respawn and penalty

section('Hazards, respawn and scoring');
{
  // L7: walking into the first shard breach kills the player, then respawns after DYING_TICKS.
  const sim = new Simulation(getLevel(7));
  let died = false;
  for (let i = 0; i < 120; i++) {
    const events = sim.step({ ...EMPTY_INPUT, right: true });
    if (events.some((e) => e.type === 'death')) {
      died = true;
      break;
    }
  }
  check(died && sim.phase === 'dying', 'walking into a shard breach triggers death');
  check(sim.deaths === 1, 'deaths counter increments');
  const before = sim.tick;
  let respawned = false;
  for (let i = 0; i < 60; i++) {
    const events = sim.step(EMPTY_INPUT);
    if (events.some((e) => e.type === 'respawn')) {
      respawned = true;
      break;
    }
  }
  check(respawned && sim.phase === 'active' && sim.tick === 0, 'player respawns after the death hold');
  check(before > 0 && sim.totalTicks > 0, 'chamber clock keeps counting through a fall');
  check(sim.attemptTime === 0, 'attempt clock resets on respawn');
  check(sim.player.x === getLevel(7).spawn.x, 'respawn returns the player to the chamber entrance');
}

section('Score model');
{
  check(gradeFor(1000) === 'LUCID' && gradeFor(900) === 'LUCID', 'LUCID threshold is 900');
  check(gradeFor(899) === 'ATTUNED' && gradeFor(750) === 'ATTUNED', 'ATTUNED threshold is 750');
  check(gradeFor(749) === 'DRIFTING' && gradeFor(600) === 'DRIFTING', 'DRIFTING threshold is 600');
  check(gradeFor(599) === 'FRACTURED', 'FRACTURED below 600');

  const level: LevelDef = getLevel(1);
  const perfect = scoreRun(level, { timeSec: level.parTime * 0.5, folds: 1, deaths: 0, echoesAtEnd: 1 });
  check(perfect.total === 1000, 'fast, clean run at par echoes scores 1000', String(perfect.total));

  const slow = scoreRun(level, { timeSec: level.parTime * 1.3, folds: 1, deaths: 0, echoesAtEnd: 1 });
  check(slow.timeScore === 225 && slow.total === 925, 'time bonus decays linearly past par (1.3× par → 225)', String(slow.total));

  const slower = scoreRun(level, { timeSec: level.parTime * 2.3, folds: 1, deaths: 0, echoesAtEnd: 1 });
  check(slower.timeScore === 0 && slower.total === 700, 'past 2.2× par the time bonus is zero', String(slower.total));

  const extraFolds = scoreRun(level, { timeSec: level.parTime * 0.5, folds: 3, deaths: 0, echoesAtEnd: 1 });
  check(extraFolds.precisionScore === 83, 'extra folds dilute precision proportionally (250 × 1/3)', String(extraFolds.precisionScore));

  const underPar = scoreRun(getLevel(5), { timeSec: 10, folds: 1, deaths: 0, echoesAtEnd: 4 });
  check(underPar.precisionScore === 250, 'fewer attempts than par still earn full precision', String(underPar.precisionScore));

  const doubled = scoreRun(getLevel(5), { timeSec: 10, folds: 4, deaths: 0, echoesAtEnd: 2 });
  check(doubled.precisionScore === 125, 'twice the par attempts halves precision (par 2, attempts 4)', String(doubled.precisionScore));

  const fell = scoreRun(level, { timeSec: level.parTime * 0.5, folds: 1, deaths: 1, echoesAtEnd: 1 });
  check(fell.unbrokenScore === 0 && fell.precisionScore === 125, 'one fall removes the unbroken bonus and halves precision', String(fell.total));

  const bare = scoreRun(getLevel(5), { timeSec: 10, folds: 0, deaths: 0, echoesAtEnd: 0 });
  check(bare.precisionScore === 250, 'a flawless bare run still earns full precision (par attempts are an upper bound)');
}

// ------------------------------------------------------------------ 6. saved progress sanitising

section('Saved progress sanitising');
{
  const store = new Map<string, string>();
  const stub = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  };
  Object.defineProperty(globalThis, 'localStorage', { value: stub, configurable: true, writable: true });
  const KEY = 'afterimage.progress.v1';

  store.set(
    KEY,
    JSON.stringify({
      unlocked: 99,
      completed: 'yes',
      records: {
        '0': { bestScore: 999, bestTime: 1, grade: 'LUCID', completed: true },
        '2': 'garbage',
        '3': { bestScore: 'NaN', bestTime: null, grade: 'HACKED' },
        '4': { bestScore: 1234.7, bestTime: -5, grade: 'nope', completed: true },
        '8': { bestScore: 512, bestTime: 'oops', completed: true },
      },
    }),
  );
  const p = loadProgress();
  check(p.unlocked === 8, 'unlocked is clamped to the chamber count', String(p.unlocked));
  check(
    Object.keys(p.records).join(',') === '4',
    'out-of-range, non-object and non-finite records are dropped',
    Object.keys(p.records).join(','),
  );
  const rec4 = p.records[4];
  check(
    !!rec4 && rec4.bestScore === 1000 && rec4.bestTime === 0 && rec4.grade === 'FRACTURED' && rec4.completed === true,
    'valid records are clamped and normalised',
    JSON.stringify(rec4),
  );

  store.set(KEY, JSON.stringify({ unlocked: -4, records: ['nope'], completed: false }));
  const weird = loadProgress();
  check(weird.unlocked === 1 && Object.keys(weird.records).length === 0, 'array records and negative unlocks fall back safely');

  store.set(KEY, '{not json');
  const broken = loadProgress();
  check(broken.unlocked === 1 && broken.completed === false, 'unparseable saves fall back to defaults');

  store.set(
    KEY,
    JSON.stringify({
      unlocked: 1,
      completed: false,
      records: { '1': { bestScore: 1000, bestTime: 12, grade: 'LUCID', completed: true } },
    }),
  );
  const merged = mergeLevelRecord(loadProgress(), 1, { total: 850, timeSec: 30, grade: 'ATTUNED' });
  const kept = merged.progress.records[1];
  check(
    kept.bestScore === 1000 && kept.bestTime === 12 && kept.grade === 'LUCID' && !merged.newBest,
    'a slower replay keeps the stored best score, time and grade',
  );
  check(merged.progress.unlocked === 2 && merged.unlockedNext === true, 'clearing a chamber still unlocks the next one');
}

// ------------------------------------------------------------------ summary

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
