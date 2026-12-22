/**
 * End-to-end browser test — real keyboard input in headless Chrome/Edge.
 *
 * Serves the production build in ./dist over a local static server (or uses
 * GAME_URL when provided) and drives the real UI:
 *   title → settings → mute → muted chamber start → pause focus trap → chamber
 *   select → full Chamber I clear with a keyboard fold → scorecard → Chamber II
 *   pause/resume/fold/clear → select progress → reload persistence → seeded
 *   Chamber VIII clear → finale verses and summary → archive completion.
 *
 * Run with: npm run build && npm run test:e2e
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import type { Page } from 'playwright-core';
import { formatTime } from '../src/game/levels';
import { launch, newGamePage, shot } from './browser';

const EXTERNAL_URL = process.env.GAME_URL;
const DIST_DIR = path.resolve(process.cwd(), 'dist');

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.wasm': 'application/wasm',
};

function startStaticServer(root: string): Promise<{ url: string; close: () => Promise<void> }> {
  const server = http.createServer((req, res) => {
    try {
      const rawPath = decodeURIComponent((req.url ?? '/').split('?')[0]);
      const rel = rawPath === '/' ? 'index.html' : rawPath.replace(/^\/+/, '');
      const file = path.resolve(root, rel);
      if (file !== root && !file.startsWith(root + path.sep)) {
        res.writeHead(403);
        res.end('forbidden');
        return;
      }
      fs.readFile(file, (err, data) => {
        if (err) {
          res.writeHead(404, { 'content-type': 'text/plain' });
          res.end('not found');
          return;
        }
        res.writeHead(200, {
          'content-type': MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
          'cache-control': 'no-store',
        });
        res.end(data);
      });
    } catch {
      res.writeHead(400);
      res.end('bad request');
    }
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      resolve({
        url: `http://127.0.0.1:${port}/`,
        close: () => new Promise<void>((done) => server.close(() => done())),
      });
    });
  });
}

// ------------------------------------------------------------------ assertions

let passed = 0;
let failed = 0;
const failures: string[] = [];

function check(cond: boolean, label: string, detail = ''): void {
  if (cond) {
    passed++;
    console.log(`  ok   ${label}${detail ? ` — ${detail}` : ''}`);
  } else {
    failed++;
    failures.push(label);
    console.error(`  FAIL ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

function section(title: string): void {
  console.log(`\n${title}`);
}

// ------------------------------------------------------------------ page helpers

const text = async (page: Page, selector: string): Promise<string> => {
  const loc = page.locator(selector).first();
  return ((await loc.textContent()) ?? '').replace(/\s+/g, ' ').trim();
};

const count = (page: Page, selector: string): Promise<number> => page.locator(selector).count();

const visible = (page: Page, selector: string): Promise<boolean> =>
  page.locator(selector).first().isVisible().catch(() => false);

async function waitHudTime(page: Page, seconds: number): Promise<void> {
  const target = formatTime(seconds);
  await page.waitForFunction(
    (t) => {
      const el = document.getElementById('hud-timer');
      return Boolean(el && (el.textContent ?? '') >= t);
    },
    target,
    { polling: 'raf', timeout: 30000 },
  );
}

/** Hold D until the chamber clock advances by `simSeconds` (robust to frame hitches). */
async function holdRight(page: Page, simSeconds: number): Promise<void> {
  const read = async (): Promise<number> => {
    const m = /^(\d+):(\d+\.\d+)$/.exec(await text(page, '#hud-timer'));
    return m ? Number(m[1]) * 60 + Number(m[2]) : 0;
  };
  const target = (await read()) + simSeconds;
  await page.keyboard.down('KeyD');
  await page.waitForFunction(
    (t) => {
      const m = /^(\d+):(\d+\.\d+)$/.exec(document.getElementById('hud-timer')?.textContent ?? '');
      return Boolean(m && Number(m[1]) * 60 + Number(m[2]) >= t);
    },
    target,
    { polling: 'raf', timeout: 12000 },
  );
  await page.keyboard.up('KeyD');
}

/** Dispatch a touch-flavoured pointer event on one of the on-screen controls. */
async function touchPointer(page: Page, action: string, type: 'pointerdown' | 'pointerup', pointerId: number): Promise<void> {
  await page.evaluate(
    (init) => {
      const el = document.querySelector(init.selector);
      if (!(el instanceof HTMLElement)) throw new Error(`missing ${init.selector}`);
      const rect = el.getBoundingClientRect();
      el.dispatchEvent(
        new PointerEvent(init.type, {
          bubbles: true,
          cancelable: true,
          pointerId: init.pointerId,
          pointerType: 'touch',
          isPrimary: init.pointerId === 1,
          clientX: rect.left + rect.width / 2,
          clientY: rect.top + rect.height / 2,
        }),
      );
    },
    { selector: `#touch-layer [data-touch="${action}"]`, type, pointerId },
  );
}

async function tapTouch(page: Page, action: string, pointerId: number, holdMs = 100): Promise<void> {
  await touchPointer(page, action, 'pointerdown', pointerId);
  await page.waitForTimeout(holdMs);
  await touchPointer(page, action, 'pointerup', pointerId);
}

/** Hold the on-screen right control until the chamber clock advances by `simSeconds`. */
async function holdTouchRight(page: Page, simSeconds: number, pointerId = 21): Promise<void> {
  const read = async (): Promise<number> => {
    const m = /^(\d+):(\d+\.\d+)$/.exec(await text(page, '#hud-timer'));
    return m ? Number(m[1]) * 60 + Number(m[2]) : 0;
  };
  const target = (await read()) + simSeconds;
  await touchPointer(page, 'right', 'pointerdown', pointerId);
  await page.waitForFunction(
    (t) => {
      const m = /^(\d+):(\d+\.\d+)$/.exec(document.getElementById('hud-timer')?.textContent ?? '');
      return Boolean(m && Number(m[1]) * 60 + Number(m[2]) >= t);
    },
    target,
    { polling: 'raf', timeout: 20000 },
  );
  await touchPointer(page, 'right', 'pointerup', pointerId);
}

async function waitVisible(page: Page, selector: string, timeout = 15000): Promise<void> {
  await page.waitForSelector(selector, { state: 'visible', timeout });
}

async function waitHidden(page: Page, selector: string, timeout = 15000): Promise<void> {
  await page.waitForSelector(selector, { state: 'hidden', timeout });
}

async function readSettings(page: Page): Promise<Record<string, unknown>> {
  return page.evaluate(() => JSON.parse(localStorage.getItem('afterimage.settings.v1') ?? '{}'));
}

async function readProgress(page: Page): Promise<{
  unlocked: number;
  completed: boolean;
  records: Record<string, { bestScore: number; bestTime: number; grade: string; completed: boolean }>;
}> {
  return page.evaluate(() => JSON.parse(localStorage.getItem('afterimage.progress.v1') ?? '{}'));
}

// ------------------------------------------------------------------ main

async function main(): Promise<void> {
  let server: { url: string; close: () => Promise<void> } | null = null;
  let url = EXTERNAL_URL ?? '';
  if (!url) {
    if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
      throw new Error('dist/index.html is missing. Run "npm run build" before "npm run test:e2e".');
    }
    server = await startStaticServer(DIST_DIR);
    url = server.url;
  }
  console.log(`Serving ${url}`);

  const browser = await launch();
  const { page, errors } = await newGamePage(browser, 1440, 900);

  try {
    await page.goto(url, { waitUntil: 'networkidle' });
    await waitVisible(page, '#screen-title:not(.hidden)');
    await page.waitForTimeout(500);

    // ============================================================ A. Title, settings, mute
    section('Title, settings and mute');
    check((await text(page, '#btn-play .btn-main')) === 'Enter the Archive', 'fresh title offers "Enter the Archive"');
    check((await text(page, '#btn-play .btn-sub')) === 'Begin Chamber I · First Light', 'fresh title names Chamber I');
    check(!(await visible(page, '#touch-layer')), 'on-screen touch controls stay hidden on a desktop');
    check(!(await visible(page, '.title-foot .when-touch')), 'touch-only copy is hidden on a desktop');
    await shot(page, 'e2e-title');

    await page.click('#screen-title [data-action="settings"]');
    await waitVisible(page, '#settings-layer:not(.hidden)');
    check(await visible(page, '#settings-layer .settings-panel'), 'settings panel opens from the title');

    const musicSlider = page.locator('#settings-layer input[data-setting="music"]');
    await musicSlider.fill('40');
    const musicOut = await text(page, '#settings-layer output[data-output="music"]');
    check(musicOut === '40%', 'music slider updates its readout', musicOut);
    let settings = await readSettings(page);
    check(settings.music === 0.4, 'music volume is persisted on input', String(settings.music));

    const shake = page.locator('#settings-layer input[data-setting="screenShake"]');
    await shake.uncheck({ force: true });
    settings = await readSettings(page);
    check(settings.screenShake === false, 'screen-shake toggle saves false');
    await shake.check({ force: true });
    settings = await readSettings(page);
    check(settings.screenShake === true, 'screen-shake toggle saves true again');

    await page.keyboard.press('Escape');
    await waitHidden(page, '#settings-layer');
    check(await visible(page, '#screen-title:not(.hidden)'), 'Escape closes settings back to the title');

    await page.keyboard.press('KeyM');
    await page.waitForSelector('#toast-layer .toast');
    check((await page.locator('#toast-layer .toast').last().textContent())?.includes('Sound muted') === true, 'M shows the muted toast');
    check((await readSettings(page)).muted === true, 'M persists muted=true');

    // Entering a chamber while muted keeps the HUD in sync, and Enter skips the intro plate.
    await page.click('#btn-play');
    await waitVisible(page, '#intro-layer:not(.hidden)');
    check((await text(page, '#hud-mute-state')) === 'Off', 'HUD sound button reads Off when entering a chamber while muted');
    check((await page.locator('#hud-mute').getAttribute('aria-pressed')) === 'true', 'HUD sound button exposes its muted state');
    await page.keyboard.press('Enter');
    await waitHidden(page, '#intro-layer');
    await waitHudTime(page, 0.08);
    check(true, 'Enter dismisses the intro plate and starts the chamber clock');
    await page.keyboard.press('KeyM');
    await page.waitForFunction(() => document.getElementById('hud-mute-state')?.textContent === 'On');
    check((await readSettings(page)).muted === false, 'M again persists muted=false');

    // Pause keeps keyboard focus inside its dialog.
    await page.keyboard.press('Escape');
    await waitVisible(page, '#pause-layer:not(.hidden)');
    await page.keyboard.press('Shift+Tab');
    check(
      await page.locator('#pause-layer [data-action="leave-level"]').evaluate((el) => el === document.activeElement),
      'Shift+Tab wraps to the last control inside the pause dialog',
    );
    await page.keyboard.press('Tab');
    check(
      await page.locator('#pause-layer [data-action="resume"]').evaluate((el) => el === document.activeElement),
      'Tab wraps back to the first control inside the pause dialog',
    );
    await page.click('#pause-layer [data-action="leave-level"]');
    await waitVisible(page, '#screen-select:not(.hidden)');
    await page.click('#screen-select [data-action="back-title"]');
    await waitVisible(page, '#screen-title:not(.hidden)');

    // ============================================================ B. Select + Chamber I
    section('Chamber select');
    await page.click('#screen-title [data-action="chambers"]');
    await waitVisible(page, '#screen-select:not(.hidden)');
    check((await count(page, '#screen-select .chamber-card')) === 8, 'select screen lists eight chambers');
    check((await count(page, '#screen-select .chamber-card:not([disabled])')) === 1, 'only the first chamber is open on a fresh save');
    check((await count(page, '#screen-select .chamber-card.is-locked')) === 7, 'the other seven chambers are sealed');
    check((await text(page, '#screen-select .select-tally strong')).startsWith('0000'), 'collected score starts at 0000');
    await page.waitForTimeout(450);
    await shot(page, 'e2e-select');

    await page.keyboard.press('Escape');
    await waitVisible(page, '#screen-title:not(.hidden)');

    section('Chamber I — First Light, played with the keyboard');
    await page.keyboard.press('Enter');
    await waitVisible(page, '#hud:not(.hidden)');
    await waitVisible(page, '#intro-layer:not(.hidden)');
    check((await text(page, '#hud-title')) === 'First Light', 'HUD names the chamber');
    check((await text(page, '#hud-kicker')) === 'I · The Low Archive', 'HUD names the chapter');
    check((await text(page, '#intro-layer .intro-plate h2')) === 'First Light', 'intro plate names the chamber');
    await page.waitForTimeout(250);
    await shot(page, 'e2e-intro');

    await page.mouse.click(720, 500);
    await waitHidden(page, '#intro-layer');
    check(true, 'a mouse click dismisses the intro plate');
    await waitHudTime(page, 0.1);
    await page.waitForFunction(() => {
      const hint = document.querySelector('#hint-layer .hint.is-on .hint-text');
      return Boolean(hint && (hint.textContent ?? '').includes('Stand here'));
    });
    check(true, 'first teaching prompt appears once control is handed over');

    // Walk to the plate and fold.
    await holdRight(page, 1.56);
    await page.waitForTimeout(200);
    await shot(page, 'e2e-l1-plate');
    await page.keyboard.press('KeyR');
    await page.waitForFunction(() => document.getElementById('hud-folds')?.textContent === '1');
    check((await text(page, '#hud-folds')) === '1', 'R leaves a fold in the run tally');
    check((await text(page, '#hud-deaths')) === '0', 'no falls recorded');
    check((await count(page, '#hud-pips i.is-live, #hud-pips i.is-settled')) === 1, 'echo pip appears in the HUD');
    await page.waitForFunction(() => {
      const hint = document.querySelector('#hint-layer .hint.is-on .hint-text');
      return Boolean(hint && (hint.textContent ?? '').includes('Walk through'));
    });
    check(true, 'second prompt hands over to the echo');

    await page.waitForSelector('#hud-pips i.is-settled', { timeout: 8000 });
    check((await count(page, '#hud-pips i.is-settled')) === 1, 'echo settles when its trajectory finishes');
    await shot(page, 'e2e-l1-echo');

    // Walk through the veil the echo is holding open, straight into the exit.
    await page.keyboard.down('KeyD');
    await waitVisible(page, '#complete-layer:not(.hidden)', 10000);
    await page.keyboard.up('KeyD');
    check((await text(page, '#complete-layer .grade-seal strong')) === 'LUCID', 'first clear earns LUCID');
    check((await text(page, '#complete-layer .score-total strong')) === '1000', 'first clear scores 1000 / 1000');
    check((await text(page, '#complete-layer .btn-primary .btn-main')) === 'Next chamber', 'primary action offers the next chamber');
    check((await text(page, '#complete-layer .btn-primary .btn-sub')).includes('Small Hours'), 'next chamber subtitle names Small Hours');
    check((await text(page, '#complete-layer .new-best')).includes('New personal best'), 'first clear is marked a new personal best');
    let progress = await readProgress(page);
    check(progress.unlocked === 2 && progress.records['1']?.completed === true, 'Chamber I completion unlocks Chamber II');
    check(progress.records['1']?.bestScore === 1000 && progress.records['1']?.grade === 'LUCID', 'record stores score and grade');
    await page.waitForTimeout(450);
    await shot(page, 'e2e-complete');

    // ============================================================ C. Chamber II, pause, clear
    section('Chamber II — pause, fold, clear timeline and leave');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.getElementById('hud-title')?.textContent === 'Small Hours');
    await waitVisible(page, '#intro-layer:not(.hidden)');
    check(true, 'Enter on the scorecard opens Chamber II');
    await page.waitForTimeout(200);
    await page.keyboard.press('Space');
    await waitHidden(page, '#intro-layer');
    await waitHudTime(page, 0.15);

    await page.keyboard.press('Escape');
    await waitVisible(page, '#pause-layer:not(.hidden)');
    check((await text(page, '#pause-layer .panel-sub')).includes('Small Hours'), 'pause panel names the chamber');
    const pausedA = await text(page, '#hud-timer');
    await page.waitForTimeout(350);
    const pausedB = await text(page, '#hud-timer');
    check(pausedA === pausedB, 'pause freezes the chamber clock', pausedA);
    await shot(page, 'e2e-pause');
    await page.keyboard.press('Escape');
    await waitHidden(page, '#pause-layer');
    await page.waitForTimeout(260);
    const resumed = await text(page, '#hud-timer');
    check(resumed > pausedB, 'Escape resumes the chamber clock', `${pausedB} → ${resumed}`);

    // Arrow keys move too; fold with R, then toggle sound from the HUD.
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(420);
    await page.keyboard.up('ArrowRight');
    await page.keyboard.press('KeyR');
    await page.waitForFunction(() => document.getElementById('hud-folds')?.textContent === '1');
    check((await count(page, '#hud-pips i.is-live, #hud-pips i.is-settled')) === 1, 'fold recorded in Chamber II via arrow-key movement');
    await page.click('#hud-mute');
    await page.waitForFunction(() => document.getElementById('hud-mute-state')?.textContent === 'Off');
    check((await readSettings(page)).muted === true, 'HUD sound button mutes and persists');
    await page.keyboard.press('KeyM');
    await page.waitForFunction(() => document.getElementById('hud-mute-state')?.textContent === 'On');
    check((await readSettings(page)).muted === false, 'M from the HUD unmutes');

    // Pause → Restart attempt: the clock and the fold survive, the player resets.
    await page.keyboard.press('Escape');
    await waitVisible(page, '#pause-layer:not(.hidden)');
    await page.click('#pause-layer [data-action="retry-attempt"]');
    await waitHidden(page, '#pause-layer');
    await page.waitForTimeout(200);
    check(
      (await text(page, '#hud-folds')) === '1' && (await count(page, '#hud-pips i.is-live, #hud-pips i.is-settled')) === 1,
      'Restart attempt keeps echoes and folds',
    );
    const beforeRetryClock = await text(page, '#hud-timer');
    await page.waitForTimeout(220);
    const afterRetryClock = await text(page, '#hud-timer');
    check(afterRetryClock > beforeRetryClock, 'Restart attempt resumes the chamber clock', `${beforeRetryClock} → ${afterRetryClock}`);

    // Pause → Clear timeline: echoes and the chamber clock reset.
    await page.keyboard.press('Escape');
    await waitVisible(page, '#pause-layer:not(.hidden)');
    await page.click('#pause-layer [data-action="clear-timeline"]');
    await waitHidden(page, '#pause-layer');
    await page.waitForFunction(() => document.getElementById('hud-folds')?.textContent === '0');
    check((await count(page, '#hud-pips i.is-live, #hud-pips i.is-settled')) === 0, 'Clear timeline removes echoes and pips');
    check((await count(page, '#hud-pips i.is-empty')) === 3, 'cleared pips return to empty');
    check((await text(page, '#hud-deaths')) === '0', 'clearing the timeline keeps the tally clean');
    await page.waitForTimeout(260);
    const clearedClock = await text(page, '#hud-timer');
    check(clearedClock < '00:00.70', 'Clear timeline restarts the chamber clock', clearedClock);

    // Backspace is the in-run shortcut for the same clear.
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(380);
    await page.keyboard.up('KeyD');
    await page.keyboard.press('KeyR');
    await page.waitForFunction(() => document.getElementById('hud-folds')?.textContent === '1');
    await page.keyboard.press('Backspace');
    await page.waitForFunction(() => document.getElementById('hud-folds')?.textContent === '0');
    check((await count(page, '#hud-pips i.is-live, #hud-pips i.is-settled')) === 0, 'Backspace clears echoes and pips');

    // Pause → Settings: prompts toggle, Done returns to the pause panel.
    await page.keyboard.press('Escape');
    await waitVisible(page, '#pause-layer:not(.hidden)');
    await page.click('#pause-layer [data-action="settings"]');
    await waitVisible(page, '#settings-layer:not(.hidden)');
    check(
      await page.locator('#settings-layer input[data-setting="music"]').evaluate((el) => el === document.activeElement),
      'settings opened from pause focuses the music slider',
    );
    await page.locator('#settings-layer input[data-setting="showPrompts"]').uncheck({ force: true });
    await page.click('#settings-layer [data-action="close-settings"]');
    await waitHidden(page, '#settings-layer');
    check(await visible(page, '#pause-layer:not(.hidden)'), 'Done returns to the pause panel');
    check(
      await page.locator('#pause-layer [data-action="settings"]').evaluate((el) => el === document.activeElement),
      'Done returns focus to the pause control that opened settings',
    );
    await page.keyboard.press('Escape');
    await waitHidden(page, '#pause-layer');
    await page.waitForFunction(() => document.getElementById('hint-layer')?.classList.contains('is-hidden') === true);
    check((await readSettings(page)).showPrompts === false, 'in-chamber prompts can be switched off');
    await page.keyboard.press('Escape');
    await waitVisible(page, '#pause-layer:not(.hidden)');
    await page.click('#pause-layer [data-action="settings"]');
    await waitVisible(page, '#settings-layer:not(.hidden)');
    await page.locator('#settings-layer input[data-setting="showPrompts"]').check({ force: true });
    await page.keyboard.press('Escape');
    await waitHidden(page, '#settings-layer');
    await page.keyboard.press('Escape');
    await waitHidden(page, '#pause-layer');
    await page.waitForFunction(() => document.getElementById('hint-layer')?.classList.contains('is-hidden') === false);
    check((await readSettings(page)).showPrompts === true, 'in-chamber prompts return when switched back on');

    await page.keyboard.press('Escape');
    await waitVisible(page, '#pause-layer:not(.hidden)');
    await page.click('#pause-layer [data-action="leave-level"]');
    await waitVisible(page, '#screen-select:not(.hidden)');
    check((await count(page, '#screen-select .chamber-card.is-done')) === 1, 'select screen marks Chamber I as done');
    check((await text(page, '#screen-select .chamber-card.is-done .grade-chip')) === 'LUCID', 'done card shows its grade seal');
    check((await text(page, '#screen-select .chamber-card.is-done .record-nums')).includes('1000 pts'), 'done card shows best score');
    check((await count(page, '#screen-select .chamber-card:not([disabled])')) === 2, 'Chamber II is now selectable');
    check((await text(page, '#screen-select .select-tally strong')).startsWith('1000'), 'collected score totals 1000');
    await page.waitForTimeout(450);
    await shot(page, 'e2e-select-progress');

    await page.click('#screen-select [data-action="back-title"]');
    await waitVisible(page, '#screen-title:not(.hidden)');
    check((await text(page, '#btn-play .btn-main')) === 'Continue the Ascent', 'title now offers "Continue the Ascent"');
    check((await text(page, '#btn-play .btn-sub')).includes('Chamber II') && (await text(page, '#btn-play .btn-sub')).includes('Small Hours'), 'title resumes at Chamber II');

    section('Persistence across reload');
    await page.reload({ waitUntil: 'networkidle' });
    await waitVisible(page, '#screen-title:not(.hidden)');
    check((await text(page, '#btn-play .btn-main')) === 'Continue the Ascent', 'progress survives a reload');
    settings = await readSettings(page);
    check(settings.music === 0.4, 'settings survive a reload', String(settings.music));
    await page.click('#screen-title [data-action="settings"]');
    await waitVisible(page, '#settings-layer:not(.hidden)');
    check((await page.locator('#settings-layer input[data-setting="music"]').inputValue()) === '40', 'reopened settings show the saved volume');
    await page.keyboard.press('Escape');
    await waitHidden(page, '#settings-layer');

    // ============================================================ D. Chamber VIII + finale
    section('Chamber VIII — Afterimage, four folds and the finale');
    await page.evaluate(() => {
      const records: Record<string, { bestScore: number; bestTime: number; grade: string; completed: boolean }> = {};
      for (let id = 1; id <= 7; id++) {
        records[String(id)] = { bestScore: 1000, bestTime: 10 + id, grade: 'LUCID', completed: true };
      }
      localStorage.setItem('afterimage.progress.v1', JSON.stringify({ unlocked: 8, records, completed: false }));
    });
    await page.reload({ waitUntil: 'networkidle' });
    await waitVisible(page, '#screen-title:not(.hidden)');
    check((await text(page, '#btn-play .btn-main')) === 'Continue the Ascent', 'seeded archive resumes the ascent');
    check((await text(page, '#btn-play .btn-sub')) === 'Chamber VIII · Afterimage', 'seeded archive points at Chamber VIII');

    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.getElementById('hud-title')?.textContent === 'Afterimage');
    await waitVisible(page, '#intro-layer:not(.hidden)');
    await page.waitForTimeout(200);
    await page.keyboard.press('Space');
    await waitHidden(page, '#intro-layer');
    await waitHudTime(page, 0.08);
    check((await text(page, '#hud-par')) === 'par 4 · max 4', 'final chamber shows its par and capacity');

    // Attempts 1-3: hold right and fold on the first three plates.
    await page.keyboard.down('KeyD');
    await waitHudTime(page, 0.4);
    await page.keyboard.press('KeyR');
    await page.waitForFunction(() => document.getElementById('hud-folds')?.textContent === '1');
    await waitHudTime(page, 1.64);
    await page.keyboard.press('KeyR');
    await page.waitForFunction(() => document.getElementById('hud-folds')?.textContent === '2');
    await waitHudTime(page, 3.68);
    await page.keyboard.press('KeyR');
    await page.waitForFunction(() => document.getElementById('hud-folds')?.textContent === '3');
    check((await count(page, '#hud-pips i.is-live, #hud-pips i.is-settled')) === 3, 'three echoes placed on the three floor plates');

    // Attempt 4: run to the gap, wait for the bridge, climb the stairs, fold on the high plate.
    await waitHudTime(page, 5.68);
    await page.keyboard.up('KeyD');
    await page.waitForTimeout(140);
    await waitHudTime(page, 7.13);
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(1020);
    await page.keyboard.up('KeyD');
    await page.waitForTimeout(160);
    await shot(page, 'e2e-l8-approach');

    // Hop 1 — floor onto the lower step: rise first, then drift right.
    await page.keyboard.down('Space');
    await page.waitForTimeout(280);
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(500);
    await page.keyboard.up('KeyD');
    await page.waitForTimeout(40);
    await page.keyboard.up('Space');
    await page.waitForTimeout(140);
    await shot(page, 'e2e-l8-step');

    // Hop 2 — step onto the high ledge: rise first, then drift right.
    await page.keyboard.down('Space');
    await page.waitForTimeout(250);
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(530);
    await page.keyboard.up('KeyD');
    await page.waitForTimeout(40);
    await page.keyboard.up('Space');
    await page.waitForTimeout(100);
    await page.keyboard.press('KeyR');
    await page.waitForFunction(() => document.getElementById('hud-folds')?.textContent === '4');
    await page.waitForTimeout(180);
    await shot(page, 'e2e-l8-ledge');

    // Attempt 5: walk under the stair and let the fourth echo open the final veil.
    await page.keyboard.down('KeyD');
    await waitVisible(page, '#complete-layer:not(.hidden)', 13000);
    await page.keyboard.up('KeyD');
    check((await text(page, '#complete-layer .grade-seal strong')) === 'LUCID', 'final chamber cleared LUCID');
    check((await text(page, '#complete-layer .score-total strong')) === '1000', 'final chamber scores 1000');
    check((await text(page, '#complete-layer .btn-primary .btn-main')) === 'Continue', 'final scorecard offers Continue');
    check((await text(page, '#complete-layer .btn-primary .btn-sub')) === 'See how the archive ends', 'final scorecard points to the ending');
    await page.waitForTimeout(450);
    await shot(page, 'e2e-complete-l8');

    // Finale verses.
    await page.keyboard.press('Enter');
    await waitVisible(page, '#finale-layer:not(.hidden)');
    await page.waitForSelector('#finale-layer [data-verse="0"]');
    check((await text(page, '#finale-layer .verse-lines')).includes('At first, there was only one of you.'), 'finale opens on the first verse');
    check((await count(page, '#finale-layer .finale-rings i')) === 3, 'finale paints three concentric rings');
    await page.waitForTimeout(350);
    await shot(page, 'e2e-finale-1');

    await page.keyboard.press('Space');
    await page.waitForSelector('#finale-layer [data-verse="1"]');
    check((await text(page, '#finale-layer .verse-lines')).includes('Then every fall stayed behind'), 'Space advances to the second verse');
    await page.waitForTimeout(300);
    await shot(page, 'e2e-finale-2');

    await page.keyboard.press('Space');
    await page.waitForSelector('#finale-layer [data-verse="2"]');
    await page.keyboard.press('Space');
    await page.waitForSelector('#finale-layer [data-verse="3"]');
    check((await text(page, '#finale-layer .verse-lines')).includes('You were never alone in it.'), 'fourth verse closes the movement');
    check((await count(page, '#finale-layer .verse-progress i')) === 4, 'verse progress shows four beats');
    await page.waitForTimeout(300);
    await shot(page, 'e2e-finale-4');

    await page.click('#finale-layer [data-action="finale-skip"]');
    await waitVisible(page, '#finale-layer .finale-summary');
    check((await text(page, '#finale-layer .finale-title')).includes('Every version of you'), 'summary carries the closing title');
    const tally = await text(page, '#finale-layer .finale-tally');
    check(tally.includes('8000'), 'summary tallies 8000 collected points', tally);
    check(tally.includes('8') && tally.includes('LUCID'), 'summary counts eight LUCID readings');
    await page.waitForTimeout(350);
    await shot(page, 'e2e-finale-summary');

    await page.click('#finale-layer [data-action="finale-return"]');
    await waitVisible(page, '#screen-title:not(.hidden)');
    check((await text(page, '#btn-play .btn-main')) === 'Return to the Archive', 'completed archive returns to the title');
    check((await text(page, '#btn-play .btn-sub')) === 'All eight chambers are in accord', 'title acknowledges the completed archive');
    progress = await readProgress(page);
    check(progress.completed === true && progress.unlocked === 8, 'archive completion is persisted');
    await shot(page, 'e2e-title-complete');

    // ============================================================ E. Touch controls
    section('Touch controls on a mobile context');
    const touch = await newGamePage(browser, 844, 390, { touch: true });
    const touchPage = touch.page;
    try {
      await touchPage.goto(url, { waitUntil: 'networkidle' });
      await waitVisible(touchPage, '#screen-title:not(.hidden)');
      await touchPage.waitForTimeout(450);
      check(
        await touchPage.evaluate(() => document.documentElement.classList.contains('is-touch')),
        'a touch device switches the interface into touch mode',
      );
      check(await visible(touchPage, '.title-foot .when-touch'), 'title footer advertises touch controls');
      check(!(await visible(touchPage, '.title-foot .when-desktop')), 'desktop-only copy is hidden on touch');
      check(!(await visible(touchPage, '#touch-layer')), 'on-screen controls stay away from the title');
      await shot(touchPage, 'e2e-touch-title');

      await touchPage.locator('#btn-play').tap();
      await waitVisible(touchPage, '#intro-layer:not(.hidden)');
      check(await visible(touchPage, '#intro-layer .intro-skip .when-touch'), 'intro invites a tap on touch devices');
      await touchPage.touchscreen.tap(422, 300);
      await waitHidden(touchPage, '#intro-layer');
      await waitHudTime(touchPage, 0.1);
      await waitVisible(touchPage, '#touch-layer:not(.hidden)');
      check((await count(touchPage, '#touch-layer .touch-btn')) === 5, 'five on-screen controls: left, right, jump, fold, clear');
      check(!(await visible(touchPage, '.hud-controls')), 'the keyboard legend gives way to touch controls');
      check(await visible(touchPage, '.hud-tally'), 'the run tally stays readable on touch');
      await touchPage.waitForTimeout(250);
      await shot(touchPage, 'e2e-touch-game');

      await touchPointer(touchPage, 'jump', 'pointerdown', 22);
      await touchPage.waitForTimeout(120);
      check(
        await touchPage.locator('#touch-layer [data-touch="jump"]').evaluate((el) => el.classList.contains('is-pressed')),
        'holding Jump lights the control',
      );
      await touchPointer(touchPage, 'jump', 'pointerup', 22);
      check(
        !(await touchPage.locator('#touch-layer [data-touch="jump"]').evaluate((el) => el.classList.contains('is-pressed'))),
        'releasing Jump clears its pressed state',
      );

      // A fold and a clear straight from the controls.
      await tapTouch(touchPage, 'fold', 23);
      await touchPage.waitForFunction(() => document.getElementById('hud-folds')?.textContent === '1');
      check((await count(touchPage, '#hud-pips i.is-live, #hud-pips i.is-settled')) === 1, 'Fold places an echo from the touch control');
      await tapTouch(touchPage, 'clear', 24);
      await touchPage.waitForFunction(() => document.getElementById('hud-folds')?.textContent === '0');
      check((await count(touchPage, '#hud-pips i.is-live, #hud-pips i.is-settled')) === 0, 'Clear wipes the timeline from the touch control');

      // Pause through the HUD, then resume from the panel.
      await touchPage.locator('#hud [data-action="pause"]').tap();
      await waitVisible(touchPage, '#pause-layer:not(.hidden)');
      check(!(await visible(touchPage, '#touch-layer')), 'on-screen controls hide while paused');
      await touchPage.locator('#pause-layer [data-action="resume"]').tap();
      await waitHidden(touchPage, '#pause-layer');
      await waitVisible(touchPage, '#touch-layer:not(.hidden)');
      check(true, 'resuming brings the touch controls back');

      // Portrait shows the rotate hint while the chamber runs.
      await touchPage.setViewportSize({ width: 390, height: 844 });
      await touchPage.waitForTimeout(250);
      check(await visible(touchPage, '#rotate-hint'), 'portrait play suggests rotating to landscape');
      await touchPage.setViewportSize({ width: 844, height: 390 });
      await touchPage.waitForTimeout(250);
      check(!(await visible(touchPage, '#rotate-hint')), 'the rotate hint disappears in landscape');

      // Full Chamber I clear using only the touch controls.
      await holdTouchRight(touchPage, 1.56);
      await tapTouch(touchPage, 'fold', 25);
      await touchPage.waitForFunction(() => document.getElementById('hud-folds')?.textContent === '1');
      await touchPage.waitForSelector('#hud-pips i.is-settled', { timeout: 8000 });
      check(true, 'the touch-placed echo settles on the plate');

      await touchPointer(touchPage, 'right', 'pointerdown', 26);
      await touchPointer(touchPage, 'left', 'pointerdown', 27);
      await touchPage.waitForTimeout(120);
      check(
        (await touchPage.locator('#touch-layer [data-touch="right"]').evaluate((el) => el.classList.contains('is-pressed'))) &&
          (await touchPage.locator('#touch-layer [data-touch="left"]').evaluate((el) => el.classList.contains('is-pressed'))),
        'two fingers can hold two controls at once',
      );
      await touchPointer(touchPage, 'left', 'pointerup', 27);
      check(
        await touchPage.locator('#touch-layer [data-touch="right"]').evaluate((el) => el.classList.contains('is-pressed')),
        'releasing one finger keeps the other control held',
      );
      await waitVisible(touchPage, '#complete-layer:not(.hidden)', 15000);
      await touchPointer(touchPage, 'right', 'pointerup', 26);
      check((await text(touchPage, '#complete-layer .grade-seal strong')) === 'LUCID', 'Chamber I clears using touch controls only');
      await touchPage.waitForTimeout(400);
      await shot(touchPage, 'e2e-touch-complete');
      check(touch.errors.length === 0, 'no console or page errors in the touch session', touch.errors.slice(0, 3).join(' | '));
    } finally {
      await touchPage.context().close();
    }

    // ============================================================ F. Console health
    section('Console health');
    check(errors.length === 0, 'no console or page errors during the whole session', errors.slice(0, 3).join(' | '));
  } catch (err) {
    failed++;
    failures.push('unexpected exception');
    console.error('\nUnexpected failure:', err);
    console.error('Console errors so far:', errors);
    await shot(page, 'e2e-failure').catch(() => undefined);
  } finally {
    await browser.close();
    await server?.close();
  }

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failures.length > 0) console.log(`Failures:\n  - ${failures.join('\n  - ')}`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
