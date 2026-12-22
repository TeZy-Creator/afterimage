import { CHAPTERS, formatScore, formatTime, LEVELS, totalBestScore } from '../game/levels';
import type {
  LevelDef,
  LevelRecord,
  LevelStats,
  PersistedProgress,
  PersistedSettings,
} from '../game/types';

export const GRADE_BLURB: Record<LevelStats['grade'], string> = {
  LUCID: 'Every self in its place. A flawless reading of the chamber.',
  ATTUNED: 'A poised crossing. The archive noticed your timing.',
  DRIFTING: 'The threshold is behind you, though the light wandered on the way.',
  FRACTURED: 'You arrived. The archive remembers the effort as much as the grace.',
};

const GRADE_ORDER: Record<string, number> = { FRACTURED: 0, DRIFTING: 1, ATTUNED: 2, LUCID: 3 };

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function hintMarkup(text: string, touch = false): string {
  if (touch) {
    const adapted = text
      .replace(/Press \[R\]/g, 'Tap Fold')
      .replace(/with \[R\]/g, 'with Fold')
      .replace(/Hold \[SPACE\]/g, 'Hold Jump');
    return esc(adapted).replace(/\[([A-Z]+)\]/g, (_m, key: string) => {
      const label = key === 'SPACE' ? 'Jump' : key === 'R' ? 'Fold' : key;
      return `<span class="hint-touch-key">${label}</span>`;
    });
  }
  return esc(text).replace(/\[([A-Z]+)\]/g, (_m, key: string) => {
    const label = key === 'SPACE' ? 'Space' : key;
    return `<kbd>${label}</kbd>`;
  });
}

export function fmtPar(seconds: number): string {
  const rounded = Math.max(0, Math.round(seconds));
  const m = Math.floor(rounded / 60);
  const s = rounded % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function primaryNextLevel(progress: PersistedProgress): LevelDef {
  const highest = LEVELS.find((l) => !progress.records[l.id]?.completed && l.id <= progress.unlocked);
  return highest ?? LEVELS[Math.min(LEVELS.length - 1, progress.unlocked - 1)] ?? LEVELS[0];
}

export function titleTemplate(progress: PersistedProgress): string {
  const next = primaryNextLevel(progress);
  const done = LEVELS.filter((l) => progress.records[l.id]?.completed).length;
  const isFresh = done === 0 && progress.unlocked === 1;
  const label = isFresh ? 'Enter the Archive' : progress.completed ? 'Return to the Archive' : 'Continue the Ascent';
  const sub = isFresh
    ? 'Begin Chamber I · First Light'
    : progress.completed
      ? 'All eight chambers are in accord'
      : `${next.kicker} · ${next.name}`;
  return `
    <div class="title-scrim" aria-hidden="true"></div>
    <header class="title-top">
      <span class="brand-mark"><i></i>The Observatory Archive</span>
      <span class="title-edition">An original browser puzzle</span>
    </header>
    <div class="title-content">
      <div class="eyebrow"><span class="eyebrow-rule"></span><span>Eight chambers between light and memory</span></div>
      <h1 class="wordmark" aria-label="Afterimage">Afterimage</h1>
      <p class="lede">Every time you fold the timeline, the self you leave behind comes back to help.</p>
      <div class="menu-actions">
        <button type="button" class="btn btn-primary btn-xl" data-action="play" id="btn-play">
          <span class="btn-copy">
            <span class="btn-main">${label}</span>
            <span class="btn-sub">${esc(sub)}</span>
          </span>
          <span class="btn-key">Enter</span>
        </button>
        <div class="menu-row">
          <button type="button" class="btn btn-ghost" data-action="chambers">
            <span>Chambers</span><span class="btn-meta">${done} / 8 sealed</span>
          </button>
          <button type="button" class="btn btn-ghost" data-action="settings">
            <span>Settings</span><span class="btn-meta">Sound &amp; motion</span>
          </button>
        </div>
      </div>
      <ol class="primer" aria-label="How Afterimage works">
        <li>
          <span class="primer-num">01</span>
          <div><strong>Cross</strong><p>Move, leap, ride what turns.</p></div>
        </li>
        <li>
          <span class="primer-num">02</span>
          <div><strong>Fold<span class="when-desktop"> with <kbd>R</kbd></span></strong><p>Leave an echo standing where you stood.</p></div>
        </li>
        <li>
          <span class="primer-num">03</span>
          <div><strong>Go together</strong><p>Your past repeats every step for you.</p></div>
        </li>
      </ol>
    </div>
    <footer class="title-foot">
      <span class="when-desktop">Keyboard + mouse</span><span class="when-touch">Touch controls</span><i></i><span>8 single-screen chambers</span><i></i><span class="when-desktop">Headphones recommended</span><span class="when-touch">Landscape recommended</span>
    </footer>
  `;
}

function chamberCard(level: LevelDef, progress: PersistedProgress): string {
  const rec: LevelRecord | undefined = progress.records[level.id];
  const locked = level.id > progress.unlocked;
  const state = locked ? 'is-locked' : rec?.completed ? 'is-done' : 'is-open';
  const par = `Par ${level.parEchoes} ${level.parEchoes === 1 ? 'echo' : 'echoes'} · ${fmtPar(level.parTime)}`;
  let body = '';
  if (locked) {
    body = `
      <span class="card-lesson">Sealed until Chamber ${String(level.id - 1).padStart(2, '0')} is complete.</span>
      <span class="card-record card-sealed"><span class="sealed-mark">◈</span><span class="record-nums">Sealed</span></span>`;
  } else if (rec?.completed) {
    body = `
      <span class="card-lesson">${esc(level.lesson)}</span>
      <span class="card-record">
        <span class="grade-chip grade-${esc(rec.grade)}">${esc(rec.grade)}</span>
        <span class="record-nums">${formatScore(rec.bestScore)} pts<em>${formatTime(rec.bestTime)}</em></span>
        <span class="card-go">Replay <b>→</b></span>
      </span>`;
  } else {
    body = `
      <span class="card-lesson">${esc(level.lesson)}</span>
      <span class="card-record card-new">
        <span class="record-nums">Unopened</span>
        <span class="card-go">Enter <b>→</b></span>
      </span>`;
  }
  return `
    <button type="button" class="chamber-card ${state} theme-${level.theme}" data-action="play-level" data-level="${level.id}"
      ${locked ? 'disabled aria-disabled="true"' : ''} aria-label="Chamber ${level.id}: ${esc(level.name)}${locked ? ' (sealed)' : ''}">
      <span class="card-top">
        <span class="card-no">${String(level.id).padStart(2, '0')}</span>
        <span class="card-par">${par}</span>
      </span>
      <span class="card-name">${esc(level.name)}</span>
      ${body}
    </button>`;
}

export function selectTemplate(progress: PersistedProgress): string {
  const total = totalBestScore(progress.records);
  const sealed = LEVELS.filter((l) => progress.records[l.id]?.completed).length;
  return `
    <div class="select-scrim" aria-hidden="true"></div>
    <div class="select-inner">
      <header class="select-head">
        <button type="button" class="btn btn-quiet" data-action="back-title">
          <span class="arrow">←</span><span>Archive</span>
        </button>
        <div class="select-title">
          <span class="eyebrow">Four chapters · Eight chambers</span>
          <h2>The Chambers</h2>
        </div>
        <div class="select-tally">
          <span>Collected score</span>
          <strong>${formatScore(total)}<small> / 8000</small></strong>
          <em>${sealed} of 8 sealed</em>
        </div>
      </header>
      <div class="chapter-grid">
        ${CHAPTERS.map((ch) => {
          const levels = ch.levels
            .map((id) => LEVELS.find((l) => l.id === id))
            .filter((l): l is LevelDef => Boolean(l));
          return `
            <section class="chapter-col theme-${ch.theme}" aria-label="${esc(ch.title)}">
              <header class="chapter-head">
                <span class="chapter-num">${ch.numeral}</span>
                <div>
                  <h3>${esc(ch.title)}</h3>
                  <span>Chambers ${String(ch.levels[0]).padStart(2, '0')}–${String(ch.levels[1]).padStart(2, '0')}</span>
                </div>
              </header>
              <div class="chapter-cards">${levels.map((l) => chamberCard(l, progress)).join('')}</div>
            </section>`;
        }).join('')}
      </div>
      <footer class="select-foot">
        <span><kbd>Enter</kbd> opens the focused chamber</span>
        <span><kbd>Esc</kbd> returns to the Archive</span>
      </footer>
    </div>
  `;
}

export function hudTemplate(level: LevelDef): string {
  return `
    <div class="hud-scrim hud-scrim-top" aria-hidden="true"></div>
    <div class="hud-scrim hud-scrim-bottom" aria-hidden="true"></div>
    <header class="hud-chamber">
      <span class="hud-kicker" id="hud-kicker">${esc(level.chapter)}</span>
      <h1 class="hud-title" id="hud-title">${esc(level.name)}</h1>
    </header>
    <div class="hud-center">
      <span class="hud-label">Chamber time</span>
      <div class="hud-timer" id="hud-timer" aria-label="Elapsed time">00:00.00</div>
      <div class="hud-echoes">
        <span class="hud-label">Echoes</span>
        <span class="echo-pips" id="hud-pips" aria-hidden="true"></span>
        <span class="hud-par" id="hud-par">max 2</span>
      </div>
    </div>
    <div class="hud-actions">
      <button type="button" class="hud-btn" data-action="mute" id="hud-mute" aria-label="Toggle sound">
        <span>Sound</span><b id="hud-mute-state">On</b><kbd>M</kbd>
      </button>
      <button type="button" class="hud-btn" data-action="pause" aria-label="Pause game">
        <span>Pause</span><kbd>Esc</kbd>
      </button>
    </div>
    <footer class="hud-controls" aria-label="Controls">
      <span class="key-hint"><kbd>A</kbd><kbd>D</kbd><span class="or">/</span><kbd>←</kbd><kbd>→</kbd> Move</span>
      <span class="key-hint"><kbd>Space</kbd> Jump — hold for height</span>
      <span class="key-hint key-fold"><kbd>R</kbd> Fold echo</span>
      <span class="key-hint"><kbd>⌫</kbd> Clear timeline</span>
    </footer>
    <div class="hud-tally" aria-label="Run tally">
      <div><span>Folds</span><b id="hud-folds">0</b></div>
      <div><span>Falls</span><b id="hud-deaths">0</b></div>
    </div>
  `;
}

export function introTemplate(level: LevelDef): string {
  return `
    <div class="intro-plate">
      <span class="eyebrow">${esc(level.chapter)}</span>
      <h2>${esc(level.name)}</h2>
      <p>${esc(level.lesson)}</p>
      <span class="intro-skip"><span class="when-desktop">Any key or click begins the chamber</span><span class="when-touch">Tap anywhere to begin</span></span>
    </div>
  `;
}

/** On-screen controls shown only during active gameplay on touch devices. */
export function touchTemplate(): string {
  return `
    <div class="touch-cluster touch-move" role="group" aria-label="Movement">
      <button type="button" class="touch-btn touch-dir" data-touch="left" tabindex="-1" aria-label="Move left">
        <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M19.5 7.5 11 16l8.5 8.5"/></svg>
        <span>Left</span>
      </button>
      <button type="button" class="touch-btn touch-dir" data-touch="right" tabindex="-1" aria-label="Move right">
        <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M12.5 7.5 21 16l-8.5 8.5"/></svg>
        <span>Right</span>
      </button>
    </div>
    <div class="touch-cluster touch-actions" role="group" aria-label="Actions">
      <button type="button" class="touch-btn touch-clear" data-touch="clear" tabindex="-1" aria-label="Clear timeline">
        <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M9 11h14M12.5 11l1 12h5l1-12M13.8 11V8.4h4.4V11M14.6 15v4.4M17.4 15v4.4"/></svg>
        <span>Clear</span>
      </button>
      <button type="button" class="touch-btn touch-fold" data-touch="fold" tabindex="-1" aria-label="Fold echo">
        <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 5.5 23 16l-7 10.5L9 16ZM16 5.5V26.5M9 16h14"/></svg>
        <span>Fold</span>
      </button>
      <button type="button" class="touch-btn touch-jump" data-touch="jump" tabindex="-1" aria-label="Jump">
        <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 25V8M9.5 14.5 16 8l6.5 6.5M10 27h12"/></svg>
        <span>Jump</span>
      </button>
    </div>
  `;
}

export function pauseTemplate(level: LevelDef, sim: { elapsed: number; folds: number; deaths: number; echoes: number }): string {
  return `
    <div class="panel pause-panel">
      <span class="eyebrow">Interlude</span>
      <h2 class="panel-title">Paused</h2>
      <p class="panel-sub">${esc(level.chapter)} — <em>${esc(level.name)}</em></p>
      <div class="stat-strip">
        <div><span>Chamber time</span><b>${formatTime(sim.elapsed)}</b></div>
        <div><span>Echoes</span><b>${sim.echoes} <small>/ ${level.echoCapacity}</small></b></div>
        <div><span>Folds</span><b>${sim.folds}</b></div>
        <div><span>Falls</span><b>${sim.deaths}</b></div>
      </div>
      <div class="pause-actions">
        <button type="button" class="btn btn-primary btn-wide" data-action="resume">
          <span class="btn-copy"><span class="btn-main">Resume chamber</span><span class="btn-sub">The timeline waits</span></span>
          <span class="btn-key">Esc</span>
        </button>
        <div class="pause-grid">
          <button type="button" class="btn btn-ghost" data-action="retry-attempt">
            <span>Restart attempt</span><span class="btn-meta">Not recorded</span>
          </button>
          <button type="button" class="btn btn-ghost" data-action="clear-timeline">
            <span>Clear timeline</span><span class="btn-meta">Erase echoes</span>
          </button>
          <button type="button" class="btn btn-ghost" data-action="settings">
            <span>Settings</span><span class="btn-meta">Sound &amp; motion</span>
          </button>
          <button type="button" class="btn btn-ghost btn-danger" data-action="leave-level">
            <span>Leave chamber</span><span class="btn-meta">Records kept</span>
          </button>
        </div>
      </div>
      <div class="pause-legend">
        <span><kbd>A</kbd><kbd>D</kbd> / <kbd>←</kbd><kbd>→</kbd> Move</span>
        <span><kbd>Space</kbd> Jump</span>
        <span><kbd>R</kbd> Fold</span>
        <span><kbd>Backspace</kbd> Clear</span>
        <span><kbd>M</kbd> Sound</span>
      </div>
    </div>
  `;
}

function scoreRow(label: string, detail: string, value: number, max: number): string {
  const pct = Math.round((value / max) * 100);
  return `
    <div class="score-row">
      <div class="score-row-copy">
        <strong>${label}</strong><span>${esc(detail)}</span>
      </div>
      <div class="score-bar" aria-hidden="true"><i style="--pct:${pct}%"></i></div>
      <div class="score-value"><b>${value}</b><small>/ ${max}</small></div>
    </div>`;
}

export function completeTemplate(
  level: LevelDef,
  stats: LevelStats,
  outcome: { newBest: boolean; bestScore: number },
  next: LevelDef | null,
): string {
  const attempts = stats.folds + stats.deaths;
  const primary = next
    ? `<button type="button" class="btn btn-primary btn-wide" data-action="next-level">
         <span class="btn-copy"><span class="btn-main">Next chamber</span><span class="btn-sub">${esc(next.kicker)} · ${esc(next.name)}</span></span>
         <span class="btn-key">Enter</span>
       </button>`
    : `<button type="button" class="btn btn-primary btn-wide" data-action="finale">
         <span class="btn-copy"><span class="btn-main">Continue</span><span class="btn-sub">See how the archive ends</span></span>
         <span class="btn-key">Enter</span>
       </button>`;
  return `
    <div class="complete-wrap">
      <section class="complete-left">
        <span class="eyebrow">${esc(level.chapter)} · Chamber complete</span>
        <h2 class="complete-title">${esc(level.name)}</h2>
        <div class="grade-seal grade-${stats.grade}">
          <span class="seal-label">Grade</span>
          <strong>${stats.grade}</strong>
          <span class="seal-sub">${stats.total} / 1000</span>
        </div>
        <p class="grade-blurb">${GRADE_BLURB[stats.grade]}</p>
        ${outcome.newBest ? '<span class="new-best">✦ New personal best</span>' : `<span class="new-best is-muted">Personal best ${formatScore(outcome.bestScore)}</span>`}
      </section>
      <section class="complete-right">
        <div class="score-card">
          <div class="score-head">
            <span>Reading of the chamber</span>
            <span>${formatTime(stats.timeSec)} <em>par ${fmtPar(level.parTime)}</em></span>
          </div>
          ${scoreRow('Completion', 'The threshold was crossed', stats.completion, 300)}
          ${scoreRow('Time', `${formatTime(stats.timeSec)} · par ${fmtPar(level.parTime)}`, stats.timeScore, 300)}
          ${scoreRow(
            'Finesse',
            `Par ${stats.parEchoes} · ${stats.folds} fold${stats.folds === 1 ? '' : 's'}, ${stats.deaths} fall${stats.deaths === 1 ? '' : 's'}`,
            stats.precisionScore,
            250,
          )}
          ${scoreRow('Unbroken', stats.deaths === 0 ? 'Not a single fall' : `${stats.deaths} fall${stats.deaths === 1 ? '' : 's'} in the dark`, stats.unbrokenScore, 150)}
          <div class="score-total">
            <span>Total</span>
            <strong>${stats.total}</strong>
            <small>/ 1000</small>
          </div>
        </div>
        <div class="complete-meta">${attempts} attempt${attempts === 1 ? '' : 's'} · ${stats.echoesAtEnd} echo${stats.echoesAtEnd === 1 ? '' : 'es'} at close · Par ${stats.parEchoes}</div>
        <div class="complete-actions">
          ${primary}
          <div class="complete-row">
            <button type="button" class="btn btn-ghost" data-action="replay-level"><span>Replay chamber</span></button>
            <button type="button" class="btn btn-ghost" data-action="leave-level"><span>All chambers</span></button>
          </div>
        </div>
      </section>
    </div>
  `;
}

export const FINALE_VERSE_MS = [3400, 3800, 4200, 4200];

export const FINALE_VERSES: string[][] = [
  ['At first, there was only one of you.'],
  ['Then every fall stayed behind —', 'and learned to help.'],
  ['A hand on a plate. A shoulder at a gate.', 'A step repeated across the dark.'],
  ['You did not cross the archive alone.', 'You were never alone in it.'],
];

export function finaleVerseTemplate(index: number): string {
  const lines = FINALE_VERSES[index];
  const total = FINALE_VERSES.length;
  return `
    <div class="finale-verse finale-enter" data-verse="${index}" data-action="finale-next">
      <div class="finale-rings" aria-hidden="true"><i></i><i></i><i></i></div>
      <span class="eyebrow">The White Aperture · Final movement</span>
      <div class="verse-lines">
        ${lines.map((l, i) => `<p class="${i === lines.length - 1 && index === total - 1 ? 'is-emphasis' : ''}">${esc(l)}</p>`).join('')}
      </div>
      <div class="verse-progress" aria-hidden="true">
        ${FINALE_VERSES.map((_, i) => `<i class="${i === index ? 'is-on' : i < index ? 'is-past' : ''}"></i>`).join('')}
      </div>
      <span class="verse-hint"><span class="when-desktop">${index === total - 1 ? 'Press Space to see what you made' : 'Click or press Space to continue'}</span><span class="when-touch">${index === total - 1 ? 'Tap to see what you made' : 'Tap to continue'}</span></span>
    </div>
    <div class="finale-topbar">
      <span class="brand-mark"><i></i>Afterimage</span>
      <button type="button" class="btn btn-quiet" data-action="finale-skip"><span>Skip to summary</span><span class="arrow">→</span></button>
    </div>
  `;
}

export function finaleSummaryTemplate(progress: PersistedProgress): string {
  const total = totalBestScore(progress.records);
  const records = Object.values(progress.records).filter((r) => r.completed);
  const lucid = records.filter((r) => r.grade === 'LUCID').length;
  const topGrade = records.reduce<string>((best, r) => (GRADE_ORDER[r.grade] > GRADE_ORDER[best] ? r.grade : best), 'FRACTURED');
  return `
    <div class="finale-topbar">
      <span class="brand-mark"><i></i>Afterimage</span>
      <span class="finale-topbar-note">The archive in accord</span>
    </div>
    <div class="finale-summary finale-enter">
      <div class="finale-rings" aria-hidden="true"><i></i><i></i><i></i></div>
      <span class="eyebrow">Eight chambers sealed</span>
      <h2 class="finale-title">Every version of you,<br /><em>in place.</em></h2>
      <p class="finale-sub">The veils rest open. The echoes keep their watch. Whatever the archive was waiting for, it has found it in you — in all of you.</p>
      <div class="finale-tally">
        <div><span>Collected score</span><b>${formatScore(total)}</b><small>/ 8000</small></div>
        <div><span>Lucid readings</span><b>${lucid}</b><small>/ 8</small></div>
        <div><span>Highest grade</span><b class="tally-grade">${topGrade}</b><small>${records.length} sealed</small></div>
      </div>
      <div class="finale-credits">
        <p><strong>Afterimage</strong> is an original single-player co-op puzzle in eight chambers, made for the browser.</p>
        <p>Design, code, procedural art and sound built with Phaser 3, TypeScript and WebAudio. No external art assets, no accounts.</p>
      </div>
      <div class="finale-actions">
        <button type="button" class="btn btn-primary" data-action="finale-return">
          <span>Return to the Archive</span><span class="btn-key">Enter</span>
        </button>
        <button type="button" class="btn btn-ghost" data-action="replay-eight"><span>Replay Chamber VIII</span></button>
      </div>
    </div>
  `;
}

function settingRowRange(key: 'music' | 'sfx', title: string, desc: string, value: number): string {
  const pct = Math.round(value * 100);
  return `
    <label class="setting-row">
      <span class="setting-copy"><strong>${title}</strong><small>${desc}</small></span>
      <span class="range-wrap">
        <input type="range" min="0" max="100" step="1" value="${pct}" data-setting="${key}" aria-label="${title} volume" />
        <output data-output="${key}">${pct}%</output>
      </span>
    </label>`;
}

function settingRowToggle(
  key: 'muted' | 'screenShake' | 'reducedMotion' | 'showPrompts',
  title: string,
  desc: string,
  checked: boolean,
): string {
  return `
    <label class="setting-row">
      <span class="setting-copy"><strong>${title}</strong><small>${desc}</small></span>
      <span class="switch">
        <input type="checkbox" data-setting="${key}" ${checked ? 'checked' : ''} aria-label="${title}" />
        <i aria-hidden="true"></i>
      </span>
    </label>`;
}

export function settingsTemplate(settings: PersistedSettings, canClose: boolean): string {
  return `
    <div class="panel settings-panel">
      <span class="eyebrow">Fine tuning</span>
      <h2 class="panel-title">Settings</h2>
      <div class="settings-list">
        ${settingRowRange('music', 'Music', 'Procedural pads, bells and pulse', settings.music)}
        ${settingRowRange('sfx', 'Sound effects', 'Footsteps, folds, veils and chimes', settings.sfx)}
        ${settingRowToggle('muted', 'Mute all sound', '<span class="when-desktop">Also toggled with M anywhere</span><span class="when-touch">Silences every sound</span>', settings.muted)}
        ${settingRowToggle('screenShake', 'Screen shake', 'Emphasise folds, falls and thresholds', settings.screenShake)}
        ${settingRowToggle('reducedMotion', 'Reduced motion', 'Calmer flashes, particles and drift', settings.reducedMotion)}
        ${settingRowToggle('showPrompts', 'In-chamber prompts', 'Show annotations that teach each room', settings.showPrompts)}
      </div>
      <div class="settings-foot">
        <span>Changes save automatically to this browser.</span>
        ${
          canClose
            ? `<button type="button" class="btn btn-primary" data-action="close-settings"><span>Done</span><span class="btn-key">Esc</span></button>`
            : ''
        }
      </div>
    </div>
  `;
}
