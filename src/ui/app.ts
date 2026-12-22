import { Soundscape } from '../game/audio';
import { VIEW_H, VIEW_W } from '../game/constants';
import type { GameScene, SceneBridge } from '../game/GameScene';
import { formatTime, getLevel, LEVELS } from '../game/levels';
import {
  loadProgress,
  loadSettings,
  mergeLevelRecord,
  saveSettings,
} from '../game/storage';
import type {
  HintDef,
  InputFrame,
  LevelDef,
  LevelStats,
  PersistedProgress,
  PersistedSettings,
  SimEvent,
  ThemeId,
} from '../game/types';
import * as T from './templates';

type ScreenName = 'title' | 'select' | 'game';
type OverlayName = 'none' | 'intro' | 'pause' | 'complete' | 'finale';
type TouchAction = 'left' | 'right' | 'jump' | 'fold' | 'clear';

interface HintEntry {
  def: HintDef;
  el: HTMLDivElement;
  active: boolean;
  nudge: boolean;
}

interface PendingOutcome {
  newBest: boolean;
  bestScore: number;
  unlockedNext: boolean;
}

export interface AppHooks {
  onSceneReady: () => void;
}

function must<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Afterimage UI element #${id} is missing.`);
  return el as T;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

const FOCUSABLE =
  'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

export class App {
  readonly bridge: SceneBridge;
  private readonly hooks: AppHooks;

  private readonly frame = must<HTMLElement>('frame');
  private readonly titleLayer = must<HTMLElement>('screen-title');
  private readonly selectLayer = must<HTMLElement>('screen-select');
  private readonly hudLayer = must<HTMLElement>('hud');
  private readonly hintLayer = must<HTMLElement>('hint-layer');
  private readonly touchLayer = must<HTMLElement>('touch-layer');
  private readonly introLayer = must<HTMLElement>('intro-layer');
  private readonly pauseLayer = must<HTMLElement>('pause-layer');
  private readonly completeLayer = must<HTMLElement>('complete-layer');
  private readonly finaleLayer = must<HTMLElement>('finale-layer');
  private readonly settingsLayer = must<HTMLElement>('settings-layer');
  private readonly toastLayer = must<HTMLElement>('toast-layer');

  private scene: GameScene | null = null;
  private settings: PersistedSettings;
  private progress: PersistedProgress;
  private audio: Soundscape;

  private screen: ScreenName = 'title';
  private overlay: OverlayName = 'none';
  private settingsOpen = false;
  private settingsReturnFocus: HTMLElement | null = null;

  private currentLevel: LevelDef | null = null;
  private currentStats: LevelStats | null = null;
  private lastOutcome: PendingOutcome = { newBest: false, bestScore: 0, unlockedNext: false };
  private completePending = false;
  private completeAt = 0;
  private pendingFinale = false;

  private introStart = 0;
  private introEnd = 0;
  private introToken = 0;

  private finaleStage: 'verses' | 'summary' = 'verses';
  private finaleVerse = 0;
  private finaleStart = 0;
  private finaleDeadline = 0;

  private hints: HintEntry[] = [];
  private pipEls: HTMLElement[] = [];
  private hudCache = '';
  private pipCache = '';
  private hintLayerHidden = false;

  private keys = { left: false, right: false, jump: false };
  private touchKeys = { left: false, right: false, jump: false };
  private touchMode = false;
  private touchPointers = new Map<number, { action: TouchAction; btn: HTMLButtonElement }>();
  private jumpQueued = false;
  private foldQueued = false;
  private clearQueued = false;

  private toastTimer = 0;
  private lastHoverSound = 0;
  private lastHoverTarget: EventTarget | null = null;

  constructor(hooks: AppHooks) {
    this.hooks = hooks;
    this.settings = loadSettings();
    this.progress = loadProgress();
    this.audio = new Soundscape(this.settings);
    this.bridge = {
      sampleInput: () => this.sampleInput(),
      onSimEvents: (events) => this.onSimEvents(events),
      onLevelComplete: (stats) => this.onLevelComplete(stats),
      onSceneReady: () => this.hooks.onSceneReady(),
    };
    this.touchMode = this.detectTouch();
    this.applyTouchClasses();
    this.touchLayer.innerHTML = T.touchTemplate();
    this.bindInput();
    this.showTitle();
    requestAnimationFrame((ts) => this.tick(ts));
  }

  // -------------------------------------------------------------- scene hooks

  attachScene(scene: GameScene): void {
    this.scene = scene;
    scene.applySettings(this.settings);
    if (this.screen === 'title' || this.screen === 'select') scene.setAttract(this.backdropTheme());
    this.fitFrame();
  }

  private fitFrame(): void {
    const vv = window.visualViewport;
    const vw = Math.round(vv?.width ?? window.innerWidth);
    const vh = Math.round(vv?.height ?? window.innerHeight);
    let scale = Math.min(vw / VIEW_W, vh / VIEW_H);
    if (!this.touchMode && vw > 1360 && vh > 800) scale *= 0.965;
    scale = Math.max(0.2, scale);
    this.frame.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(4)})`;
  }

  private sampleInput(): InputFrame {
    const f: InputFrame = {
      left: this.keys.left || this.touchKeys.left,
      right: this.keys.right || this.touchKeys.right,
      jump: this.keys.jump || this.touchKeys.jump,
      jumpPressed: this.jumpQueued,
      fold: this.foldQueued,
      clear: this.clearQueued,
    };
    this.jumpQueued = false;
    this.foldQueued = false;
    this.clearQueued = false;
    return f;
  }

  private clearKeys(): void {
    this.keys.left = this.keys.right = this.keys.jump = false;
    this.touchKeys.left = this.touchKeys.right = this.touchKeys.jump = false;
    this.jumpQueued = false;
    this.foldQueued = false;
    this.clearQueued = false;
    this.releaseTouchPointers();
  }

  private onSimEvents(events: SimEvent[]): void {
    this.audio.handleEvents(events);
    if (events.some((e) => e.type === 'fold')) {
      const session = this.scene?.getSession();
      if (session?.sim.lastDrop) this.toast('Oldest echo dissolved — the chamber holds no more.');
    }
  }

  private onLevelComplete(stats: LevelStats): void {
    const level = this.currentLevel ?? getLevel(stats.levelId);
    const res = mergeLevelRecord(this.progress, level.id, {
      total: stats.total,
      timeSec: stats.timeSec,
      grade: stats.grade,
    });
    this.progress = res.progress;
    this.lastOutcome = {
      newBest: res.newBest,
      bestScore: this.progress.records[level.id]?.bestScore ?? stats.total,
      unlockedNext: res.unlockedNext,
    };
    this.currentStats = stats;
    this.completePending = true;
    this.completeAt = performance.now() + (this.settings.reducedMotion ? 480 : 1080);
    this.pendingFinale = level.id === LEVELS.length;
    this.foldQueued = false;
    this.clearQueued = false;
    this.jumpQueued = false;
    this.syncTouchLayer();
  }

  // ------------------------------------------------------------- input events

  private bindInput(): void {
    window.addEventListener('keydown', (e) => this.handleKeyDown(e));
    window.addEventListener('keyup', (e) => this.handleKeyUp(e));
    window.addEventListener('blur', () => this.clearKeys());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.clearKeys();
        if (this.screen === 'game' && this.overlay === 'none' && !this.completePending) this.openPause();
      }
    });

    const unlock = (): void => {
      this.audio.unlock();
      this.audio.applySettings(this.settings);
    };
    window.addEventListener('pointerdown', unlock, { capture: true });
    window.addEventListener('keydown', unlock, { capture: true });

    this.frame.addEventListener('click', (e) => this.handleClick(e));
    this.frame.addEventListener('pointerover', (e) => this.handlePointerOver(e));
    this.settingsLayer.addEventListener('input', (e) => this.handleSettingInput(e));
    window.addEventListener('resize', () => this.fitFrame());
    window.addEventListener('orientationchange', () => {
      window.setTimeout(() => this.fitFrame(), 80);
      window.setTimeout(() => this.fitFrame(), 320);
    });
    window.visualViewport?.addEventListener('resize', () => this.fitFrame());
    window.visualViewport?.addEventListener('scroll', () => this.fitFrame());
    this.bindTouch();
    this.fitFrame();
  }

  // -------------------------------------------------------------- touch controls

  private detectTouch(): boolean {
    const nav = navigator as Navigator & { maxTouchPoints?: number };
    const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    return (nav.maxTouchPoints ?? 0) > 0 || 'ontouchstart' in window || coarse;
  }

  private applyTouchClasses(): void {
    document.documentElement.classList.toggle('is-touch', this.touchMode);
    document.body.classList.toggle('is-touch', this.touchMode);
  }

  private enableTouchMode(): void {
    if (this.touchMode) return;
    this.touchMode = true;
    this.applyTouchClasses();
    this.fitFrame();
    for (const h of this.hints) {
      const textEl = h.el.querySelector<HTMLElement>('.hint-text');
      if (textEl) textEl.innerHTML = T.hintMarkup(h.def.text, true);
    }
    this.syncTouchLayer();
  }

  private bindTouch(): void {
    window.addEventListener(
      'pointerdown',
      (e) => {
        if (e.pointerType === 'touch') this.enableTouchMode();
      },
      { capture: true, passive: true },
    );

    const layer = this.touchLayer;
    layer.addEventListener('pointerdown', (e) => this.handleTouchDown(e));
    layer.addEventListener('pointerup', (e) => this.handleTouchRelease(e));
    layer.addEventListener('pointercancel', (e) => this.handleTouchRelease(e));
    layer.addEventListener('lostpointercapture', (e) => this.handleTouchRelease(e));
    layer.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private handleTouchDown(e: PointerEvent): void {
    const target = e.target instanceof HTMLElement ? e.target.closest<HTMLButtonElement>('[data-touch]') : null;
    if (!target || target.disabled) return;
    e.preventDefault();
    const action = target.dataset.touch as TouchAction;
    if (!action) return;
    if (this.screen !== 'game' || this.overlay !== 'none' || this.completePending || this.settingsOpen) return;

    this.audio.unlock();
    this.audio.applySettings(this.settings);
    if (this.touchPointers.has(e.pointerId)) this.releaseTouchPointer(e.pointerId);
    try {
      target.setPointerCapture(e.pointerId);
    } catch {
      /* pointer capture can fail for already-ended pointers */
    }
    this.touchPointers.set(e.pointerId, { action, btn: target });
    target.classList.add('is-pressed');
    this.syncTouchKeys();

    switch (action) {
      case 'jump':
        this.jumpQueued = true;
        break;
      case 'fold':
        this.foldQueued = true;
        break;
      case 'clear':
        this.clearQueued = true;
        break;
      default:
        break;
    }
  }

  private handleTouchRelease(e: PointerEvent): void {
    if (this.touchPointers.has(e.pointerId)) this.releaseTouchPointer(e.pointerId);
  }

  private releaseTouchPointer(pointerId: number): void {
    const entry = this.touchPointers.get(pointerId);
    if (!entry) return;
    this.touchPointers.delete(pointerId);
    let stillUsed = false;
    for (const p of this.touchPointers.values()) {
      if (p.btn === entry.btn) {
        stillUsed = true;
        break;
      }
    }
    if (!stillUsed) entry.btn.classList.remove('is-pressed');
    this.syncTouchKeys();
  }

  private releaseTouchPointers(): void {
    this.touchPointers.clear();
    this.touchKeys.left = this.touchKeys.right = this.touchKeys.jump = false;
    for (const btn of Array.from(this.touchLayer.querySelectorAll<HTMLElement>('.touch-btn.is-pressed'))) {
      btn.classList.remove('is-pressed');
    }
  }

  private syncTouchKeys(): void {
    let left = false;
    let right = false;
    let jump = false;
    for (const p of this.touchPointers.values()) {
      if (p.action === 'left') left = true;
      else if (p.action === 'right') right = true;
      else if (p.action === 'jump') jump = true;
    }
    this.touchKeys.left = left;
    this.touchKeys.right = right;
    this.touchKeys.jump = jump;
  }

  private syncTouchLayer(): void {
    const active =
      this.touchMode &&
      this.screen === 'game' &&
      !this.settingsOpen &&
      this.overlay === 'none' &&
      !this.completePending;
    this.touchLayer.classList.toggle('hidden', !active);
    document.documentElement.classList.toggle('is-playing', active);
    if (!active) {
      this.releaseTouchPointers();
      this.touchKeys.left = this.touchKeys.right = this.touchKeys.jump = false;
    }
  }

  private isInteractiveTarget(target: EventTarget | null): boolean {
    return target instanceof HTMLElement && Boolean(target.closest('button, input, select, textarea, a'));
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const code = e.code;

    if (code === 'KeyM' && !e.repeat) {
      e.preventDefault();
      this.audio.unlock();
      this.toggleMute();
      return;
    }

    if (code === 'Tab') {
      const modal = this.activeModalLayer();
      if (modal) {
        this.trapTab(e, modal);
        return;
      }
    }

    if (this.settingsOpen) {
      if (code === 'Escape') {
        e.preventDefault();
        this.closeSettings();
      }
      return;
    }

    // Screen-specific modal overlays first.
    if (this.screen === 'game') {
      if (this.overlay === 'intro') {
        if (this.isIntroSkipKey(code)) {
          e.preventDefault();
          this.tryFinishIntro();
        }
        return;
      }
      if (this.overlay === 'pause') {
        if (code === 'Escape' && !e.repeat) {
          e.preventDefault();
          this.resumeGame();
        }
        return;
      }
      if (this.overlay === 'complete') {
        if (code === 'Escape' && !e.repeat) {
          e.preventDefault();
          this.leaveToSelect();
          return;
        }
        if (code === 'Enter' && !e.repeat && !this.isInteractiveTarget(e.target)) {
          e.preventDefault();
          this.completePrimary();
        }
        return;
      }
      if (this.overlay === 'finale') {
        if (this.finaleStage === 'verses') {
          if ((code === 'Space' || code === 'Enter' || code === 'ArrowRight') && !e.repeat) {
            e.preventDefault();
            this.advanceFinale();
          } else if (code === 'Escape' && !e.repeat) {
            e.preventDefault();
            this.showFinaleSummary();
          }
        } else if (code === 'Escape' && !e.repeat) {
          e.preventDefault();
          this.finaleReturnHome();
        } else if (code === 'Enter' && !e.repeat && !this.isInteractiveTarget(e.target)) {
          e.preventDefault();
          this.finaleReturnHome();
        }
        return;
      }
    }

    if (this.screen === 'select') {
      if (code === 'Escape' && !e.repeat) {
        e.preventDefault();
        this.showTitle();
      } else if (code === 'Enter' && !e.repeat && !this.isInteractiveTarget(e.target)) {
        e.preventDefault();
        this.startPrimary();
      }
      return;
    }

    if (this.screen === 'title') {
      if (code === 'Escape' && !e.repeat) {
        e.preventDefault();
        this.showTitle();
      } else if (code === 'Enter' && !e.repeat && !this.isInteractiveTarget(e.target)) {
        e.preventDefault();
        this.startPrimary();
      }
      return;
    }

    // Active gameplay.
    if (this.completePending) return;
    if (this.isGameKey(code) || code === 'KeyR' || code === 'Backspace' || code === 'Escape') e.preventDefault();
    switch (code) {
      case 'ArrowLeft':
      case 'KeyA':
        this.keys.left = true;
        break;
      case 'ArrowRight':
      case 'KeyD':
        this.keys.right = true;
        break;
      case 'Space':
      case 'ArrowUp':
      case 'KeyW':
        if (!e.repeat) this.jumpQueued = true;
        this.keys.jump = true;
        break;
      case 'KeyR':
        if (!e.repeat) this.foldQueued = true;
        break;
      case 'Backspace':
        if (!e.repeat) this.clearQueued = true;
        break;
      case 'Escape':
        if (!e.repeat) this.openPause();
        break;
      default:
        break;
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    if (this.settingsOpen) return;
    switch (e.code) {
      case 'ArrowLeft':
      case 'KeyA':
        this.keys.left = false;
        break;
      case 'ArrowRight':
      case 'KeyD':
        this.keys.right = false;
        break;
      case 'Space':
      case 'ArrowUp':
      case 'KeyW':
        this.keys.jump = false;
        break;
      default:
        break;
    }
  }

  private isGameKey(code: string): boolean {
    return (
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'ArrowUp' ||
      code === 'Space' ||
      code === 'KeyA' ||
      code === 'KeyD' ||
      code === 'KeyW' ||
      code === 'KeyR' ||
      code === 'Backspace'
    );
  }

  /** Any key dismisses the chamber title plate, except browser/accessibility keys. */
  private isIntroSkipKey(code: string): boolean {
    if (
      code === 'Tab' ||
      code === 'Shift' ||
      code === 'Control' ||
      code === 'Alt' ||
      code === 'Meta' ||
      code === 'CapsLock' ||
      code === 'ContextMenu'
    ) {
      return false;
    }
    return !/^F\d{1,2}$/.test(code);
  }

  /** The dialog that currently owns focus, if any. */
  private activeModalLayer(): HTMLElement | null {
    if (this.settingsOpen) return this.settingsLayer;
    if (this.screen !== 'game') return null;
    if (this.overlay === 'pause') return this.pauseLayer;
    if (this.overlay === 'complete') return this.completeLayer;
    if (this.overlay === 'finale') return this.finaleLayer;
    return null;
  }

  /** Keep Tab / Shift+Tab cycling inside an open dialog. */
  private trapTab(e: KeyboardEvent, layer: HTMLElement): void {
    const items = Array.from(layer.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (el) => el.getClientRects().length > 0,
    );
    if (items.length === 0) return;
    e.preventDefault();
    const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const index = active ? items.indexOf(active) : -1;
    let next: number;
    if (index < 0) next = e.shiftKey ? items.length - 1 : 0;
    else next = (index + (e.shiftKey ? -1 : 1) + items.length) % items.length;
    items[next].focus({ preventScroll: true });
  }

  private handleClick(e: MouseEvent): void {
    const target = e.target instanceof HTMLElement ? e.target.closest<HTMLElement>('[data-action]') : null;
    if (this.screen === 'game' && this.overlay === 'intro' && target?.dataset.action !== 'mute') {
      if (target && (target as HTMLButtonElement).disabled) return;
      this.tryFinishIntro();
      return;
    }
    if (!target) return;
    if ((target as HTMLButtonElement).disabled) return;
    this.audio.unlock();
    const action = target.dataset.action ?? '';
    if (action !== 'settings' && action !== 'mute') this.audio.playUi('click');
    switch (action) {
      case 'play':
        this.startPrimary();
        break;
      case 'chambers':
        this.showSelect();
        break;
      case 'back-title':
        this.showTitle();
        break;
      case 'settings':
        this.openSettings();
        break;
      case 'close-settings':
        this.closeSettings();
        break;
      case 'play-level':
        this.startLevel(Number(target.dataset.level ?? '1'));
        break;
      case 'pause':
        this.openPause();
        break;
      case 'resume':
        this.resumeGame();
        break;
      case 'retry-attempt':
        this.retryAttempt();
        break;
      case 'clear-timeline':
        this.clearTimeline();
        break;
      case 'leave-level':
        this.leaveToSelect();
        break;
      case 'next-level':
        this.goToNextLevel();
        break;
      case 'replay-level':
        this.replayCurrent();
        break;
      case 'finale':
        this.beginFinale();
        break;
      case 'finale-skip':
        this.showFinaleSummary();
        break;
      case 'finale-next':
        if (this.overlay === 'finale' && this.finaleStage === 'verses') this.advanceFinale();
        break;
      case 'finale-return':
        this.finaleReturnHome();
        break;
      case 'replay-eight':
        this.startLevel(LEVELS.length);
        break;
      case 'mute':
        this.toggleMute();
        break;
      default:
        break;
    }
  }

  private handlePointerOver(e: PointerEvent): void {
    const target = e.target instanceof HTMLElement ? e.target.closest<HTMLElement>('[data-action]') : null;
    if (!target || target === this.lastHoverTarget) return;
    this.lastHoverTarget = target;
    if ((target as HTMLButtonElement).disabled) return;
    const now = performance.now();
    if (now - this.lastHoverSound < 55) return;
    this.lastHoverSound = now;
    this.audio.playUi('move');
  }

  private handleSettingInput(e: Event): void {
    const target = e.target;
    if (!(target instanceof HTMLInputElement)) return;
    const key = target.dataset.setting;
    if (!key) return;
    if (key === 'music' || key === 'sfx') {
      const val = clamp(Number(target.value) / 100, 0, 1);
      this.settings[key] = val;
      const out = this.settingsLayer.querySelector<HTMLOutputElement>(`[data-output="${key}"]`);
      if (out) out.textContent = `${Math.round(val * 100)}%`;
    } else if (key === 'muted' || key === 'screenShake' || key === 'reducedMotion' || key === 'showPrompts') {
      this.settings[key] = target.checked;
      if (key === 'muted') this.syncMuteUi();
    }
    saveSettings(this.settings);
    this.audio.applySettings(this.settings);
    this.scene?.applySettings(this.settings);
  }

  // ------------------------------------------------------------ screen flow

  private backdropTheme(): ThemeId {
    if (this.progress.completed) return 'aperture';
    return getLevel(this.progress.unlocked).theme;
  }

  private primaryLevelId(): number {
    const open = LEVELS.filter((l) => l.id <= this.progress.unlocked);
    const next = open.find((l) => !this.progress.records[l.id]?.completed);
    if (next) return next.id;
    return open[open.length - 1]?.id ?? 1;
  }

  private hideGameLayers(): void {
    this.hudLayer.classList.add('hidden');
    this.hintLayer.classList.add('hidden');
    this.introLayer.classList.add('hidden');
    this.pauseLayer.classList.add('hidden');
    this.completeLayer.classList.add('hidden');
    this.finaleLayer.classList.add('hidden');
  }

  private focusIn(layer: HTMLElement, selector: string): void {
    const el = layer.querySelector<HTMLElement>(selector);
    if (el) el.focus({ preventScroll: true });
  }

  private closeSettingsInternal(duckTo = 1): void {
    this.settingsOpen = false;
    this.settingsReturnFocus = null;
    this.settingsLayer.classList.add('hidden');
    this.settingsLayer.innerHTML = '';
    this.audio.duck(duckTo);
  }

  private restoreFocusAfterModal(): void {
    if (this.screen === 'title') {
      const btn = document.getElementById('btn-play');
      if (btn) btn.focus({ preventScroll: true });
    } else if (this.screen === 'select') {
      this.focusIn(this.selectLayer, '.chamber-card:not(:disabled)');
    } else if (this.overlay === 'pause') {
      this.focusIn(this.pauseLayer, '[data-action="resume"]');
    } else if (this.overlay === 'complete') {
      this.focusIn(this.completeLayer, '.btn-primary');
    } else if (this.overlay === 'finale' && this.finaleStage === 'summary') {
      this.focusIn(this.finaleLayer, '[data-action="finale-return"]');
    }
  }

  showTitle(): void {
    if (this.settingsOpen) this.closeSettingsInternal(1);
    this.screen = 'title';
    this.overlay = 'none';
    this.completePending = false;
    this.pendingFinale = false;
    this.currentLevel = null;
    this.currentStats = null;
    this.introToken++;
    this.clearKeys();
    this.hideGameLayers();
    this.titleLayer.innerHTML = T.titleTemplate(this.progress);
    this.titleLayer.classList.remove('hidden');
    this.selectLayer.classList.add('hidden');
    this.hints = [];
    this.hintLayer.innerHTML = '';
    this.pipCache = '';
    this.hudCache = '';
    this.scene?.setPaused(false);
    this.scene?.setRunning(false);
    this.scene?.setAttract(this.backdropTheme());
    this.audio.duck(1);
    this.audio.setMood('title');
    this.syncMuteUi();
    this.syncTouchLayer();
    this.restoreFocusAfterModal();
  }

  showSelect(): void {
    if (this.settingsOpen) this.closeSettingsInternal(1);
    this.screen = 'select';
    this.overlay = 'none';
    this.completePending = false;
    this.pendingFinale = false;
    this.currentLevel = null;
    this.currentStats = null;
    this.introToken++;
    this.clearKeys();
    this.hideGameLayers();
    this.titleLayer.classList.add('hidden');
    this.selectLayer.innerHTML = T.selectTemplate(this.progress);
    this.selectLayer.classList.remove('hidden');
    this.scene?.setPaused(false);
    this.scene?.setRunning(false);
    this.scene?.setAttract(this.backdropTheme());
    this.audio.duck(1);
    this.audio.setMood('title');
    this.syncMuteUi();
    this.syncTouchLayer();
    this.restoreFocusAfterModal();
  }

  private startPrimary(): void {
    if (this.settingsOpen) return;
    this.startLevel(this.primaryLevelId());
  }

  startLevel(levelId: number): void {
    const level = getLevel(levelId);
    if (level.id > this.progress.unlocked || this.settingsOpen) return;

    this.screen = 'game';
    this.overlay = 'intro';
    this.currentLevel = level;
    this.currentStats = null;
    this.completePending = false;
    this.pendingFinale = false;
    this.introToken++;
    this.clearKeys();
    this.audio.duck(1);

    this.titleLayer.classList.add('hidden');
    this.selectLayer.classList.add('hidden');
    this.pauseLayer.classList.add('hidden');
    this.completeLayer.classList.add('hidden');
    this.finaleLayer.classList.add('hidden');

    this.hudLayer.innerHTML = T.hudTemplate(level);
    this.hudLayer.classList.remove('hidden');
    this.syncMuteUi();
    this.hudCache = '';
    this.pipCache = '';
    this.hintLayerHidden = false;
    this.hintLayer.classList.remove('hidden', 'is-hidden');
    this.hintLayer.innerHTML = '';
    this.hints = [];
    for (const def of level.hints) {
      const el = document.createElement('div');
      el.className = `hint align-${def.align ?? 'center'}`;
      el.style.left = `${def.x}px`;
      el.style.top = `${def.y}px`;
      el.innerHTML = `<span class="hint-pin" aria-hidden="true"></span><span class="hint-text">${T.hintMarkup(def.text, this.touchMode)}</span>`;
      this.hintLayer.appendChild(el);
      this.hints.push({ def, el, active: false, nudge: false });
    }

    this.introLayer.innerHTML = T.introTemplate(level);
    this.introLayer.classList.remove('hidden');
    // Restart the intro entrance animation on repeat visits.
    void this.introLayer.offsetWidth;

    this.scene?.applySettings(this.settings);
    this.scene?.startLevel(level);
    this.scene?.setRunning(false);
    this.audio.setMood(level.theme);

    const now = performance.now();
    this.introStart = now;
    this.introEnd = now + (this.settings.reducedMotion ? 1100 : 1900);
    this.updateHud();
    this.updateHints();
    this.syncTouchLayer();
  }

  private tryFinishIntro(): void {
    if (this.screen !== 'game' || this.overlay !== 'intro') return;
    this.finishIntro();
  }

  private finishIntro(): void {
    if (this.screen !== 'game' || this.overlay !== 'intro') return;
    this.overlay = 'none';
    this.introLayer.classList.add('hidden');
    this.clearKeys();
    this.scene?.setPaused(false);
    this.scene?.setRunning(true);
    this.updateHints();
    this.syncTouchLayer();
  }

  private openPause(): void {
    if (this.screen !== 'game' || this.overlay !== 'none' || this.completePending || !this.currentLevel) return;
    const session = this.scene?.getSession();
    if (!session) return;
    this.overlay = 'pause';
    this.clearKeys();
    this.scene?.setRunning(false);
    this.scene?.setPaused(true);
    this.pauseLayer.innerHTML = T.pauseTemplate(this.currentLevel, {
      elapsed: session.sim.elapsed,
      folds: session.sim.folds,
      deaths: session.sim.deaths,
      echoes: session.sim.echoes.length,
    });
    this.pauseLayer.classList.remove('hidden');
    this.audio.duck(0.28);
    this.audio.playUi('move');
    this.updateHints();
    this.syncTouchLayer();
    this.focusIn(this.pauseLayer, '[data-action="resume"]');
  }

  private resumeFromPause(): void {
    this.overlay = 'none';
    this.pauseLayer.classList.add('hidden');
    this.clearKeys();
    this.scene?.setPaused(false);
    this.scene?.setRunning(true);
    this.audio.duck(1);
    this.updateHints();
    this.syncTouchLayer();
  }

  private resumeGame(): void {
    if (this.overlay !== 'pause' || this.settingsOpen) return;
    this.resumeFromPause();
  }

  private retryAttempt(): void {
    if (this.overlay !== 'pause') return;
    this.resumeFromPause();
    this.scene?.retryAttempt();
  }

  private clearTimeline(): void {
    if (this.overlay !== 'pause') return;
    this.resumeFromPause();
    this.scene?.clearTimeline();
  }

  private leaveToSelect(): void {
    if (this.screen !== 'game') return;
    this.showSelect();
  }

  private goToNextLevel(): void {
    const level = this.currentLevel;
    if (!level || level.id >= LEVELS.length) return;
    this.startLevel(level.id + 1);
  }

  private replayCurrent(): void {
    const level = this.currentLevel;
    if (!level) return;
    this.startLevel(level.id);
  }

  // --------------------------------------------------------------- completion

  private showComplete(): void {
    if (this.screen !== 'game' || !this.completePending || !this.currentLevel || !this.currentStats) return;
    this.completePending = false;
    this.overlay = 'complete';
    this.clearKeys();
    this.scene?.setRunning(false);
    const level = this.currentLevel;
    const next = level.id < LEVELS.length ? getLevel(level.id + 1) : null;
    this.completeLayer.innerHTML = T.completeTemplate(
      level,
      this.currentStats,
      { newBest: this.lastOutcome.newBest, bestScore: this.lastOutcome.bestScore },
      next,
    );
    this.completeLayer.classList.remove('hidden');
    this.audio.duck(0.72);
    if (this.lastOutcome.newBest) this.audio.playNewBest();
    this.updateHints();
    this.syncTouchLayer();
    this.focusIn(this.completeLayer, '.btn-primary');
  }

  private completePrimary(): void {
    if (this.overlay !== 'complete' || !this.currentLevel) return;
    if (this.currentLevel.id === LEVELS.length) this.beginFinale();
    else this.goToNextLevel();
  }

  // -------------------------------------------------------------------- finale

  private beginFinale(): void {
    if (this.screen !== 'game' || !this.currentLevel) return;
    this.overlay = 'finale';
    this.completePending = false;
    this.finaleStage = 'verses';
    this.finaleVerse = 0;
    this.clearKeys();
    this.completeLayer.classList.add('hidden');
    this.introLayer.classList.add('hidden');
    this.finaleLayer.classList.remove('hidden');
    this.audio.duck(1);
    this.audio.setMood('finale');
    this.syncTouchLayer();
    this.renderFinaleVerse();
  }

  private renderFinaleVerse(): void {
    this.finaleLayer.innerHTML = T.finaleVerseTemplate(this.finaleVerse);
    this.finaleStart = performance.now();
    const hold = T.FINALE_VERSE_MS[this.finaleVerse] ?? 3400;
    this.finaleDeadline = this.finaleStart + hold + (this.settings.reducedMotion ? 900 : 0);
    this.finaleDeadline = Math.max(this.finaleDeadline, this.finaleStart + 260);
  }

  private advanceFinale(): void {
    if (this.overlay !== 'finale' || this.finaleStage !== 'verses') return;
    if (this.finaleVerse < T.FINALE_VERSES.length - 1) {
      this.finaleVerse++;
      this.renderFinaleVerse();
    } else {
      this.showFinaleSummary();
    }
  }

  private showFinaleSummary(): void {
    if (this.overlay !== 'finale') return;
    this.finaleStage = 'summary';
    this.finaleLayer.innerHTML = T.finaleSummaryTemplate(this.progress);
    this.focusIn(this.finaleLayer, '[data-action="finale-return"]');
  }

  private finaleReturnHome(): void {
    this.showTitle();
  }

  // ------------------------------------------------------------------ settings

  private openSettings(): void {
    if (this.settingsOpen) return;
    if (this.overlay === 'intro' || this.overlay === 'complete' || this.overlay === 'finale') return;
    if (this.screen === 'game' && this.overlay !== 'pause') return;
    this.settingsOpen = true;
    const opener = document.activeElement;
    this.settingsReturnFocus =
      opener instanceof HTMLElement && opener !== document.body && this.frame.contains(opener) ? opener : null;
    this.clearKeys();
    this.settingsLayer.innerHTML = T.settingsTemplate(this.settings, true);
    this.settingsLayer.classList.remove('hidden');
    this.syncMuteUi();
    this.syncTouchLayer();
    this.focusIn(this.settingsLayer, 'input[data-setting="music"]');
    if (this.screen === 'game') {
      this.scene?.setRunning(false);
      this.audio.duck(0.2);
    }
  }

  private closeSettings(): void {
    if (!this.settingsOpen) return;
    const duck = this.screen === 'game' ? (this.overlay === 'pause' ? 0.28 : this.overlay === 'complete' ? 0.72 : 1) : 1;
    const back = this.settingsReturnFocus;
    this.closeSettingsInternal(duck);
    this.clearKeys();
    this.syncTouchLayer();
    if (back && back.isConnected && back.getClientRects().length > 0) back.focus({ preventScroll: true });
    else this.restoreFocusAfterModal();
  }

  private toggleMute(): void {
    this.settings.muted = !this.settings.muted;
    saveSettings(this.settings);
    this.audio.applySettings(this.settings);
    this.scene?.applySettings(this.settings);
    this.syncMuteUi();
    if (!this.settings.muted) {
      this.audio.playUi('click');
      this.toast('Sound on');
    } else {
      this.toast('Sound muted');
    }
  }

  private syncMuteUi(): void {
    const state = document.getElementById('hud-mute-state');
    if (state) state.textContent = this.settings.muted ? 'Off' : 'On';
    const btn = document.getElementById('hud-mute');
    if (btn) {
      btn.classList.toggle('is-muted', this.settings.muted);
      btn.setAttribute('aria-pressed', String(this.settings.muted));
    }
    const cb = this.settingsLayer.querySelector<HTMLInputElement>('input[data-setting="muted"]');
    if (cb) cb.checked = this.settings.muted;
  }

  private toast(text: string): void {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    this.toastLayer.appendChild(el);
    while (this.toastLayer.children.length > 2) {
      this.toastLayer.firstElementChild?.remove();
    }
    window.setTimeout(() => {
      el.classList.add('is-out');
      window.setTimeout(() => el.remove(), 320);
    }, 2400);
  }

  // ------------------------------------------------------------------ HUD tick

  private updateHud(): void {
    if (this.screen !== 'game' || !this.currentLevel) return;
    const level = this.currentLevel;
    const session = this.scene?.getSession();
    if (!session) return;
    const sim = session.sim;

    const timeText = formatTime(sim.phase === 'complete' ? sim.currentStats().timeSec : sim.elapsed);
    const timeEl = document.getElementById('hud-timer');
    if (timeEl && timeEl.textContent !== timeText) timeEl.textContent = timeText;

    const foldsText = String(sim.folds);
    const deathsText = String(sim.deaths);
    const sig = `${level.id}|${foldsText}|${deathsText}|${level.echoCapacity}|${sim.echoes
      .map((e, i) => `${e.id}${sim.echoPoses[i]?.finished ? 's' : 'a'}`)
      .join(',')}`;
    if (sig !== this.hudCache) {
      this.hudCache = sig;
      const foldsEl = document.getElementById('hud-folds');
      if (foldsEl && foldsEl.textContent !== foldsText) foldsEl.textContent = foldsText;
      const deathsEl = document.getElementById('hud-deaths');
      if (deathsEl) {
        if (deathsEl.textContent !== deathsText) deathsEl.textContent = deathsText;
        deathsEl.classList.toggle('is-danger', sim.deaths > 0);
      }
      const cap = level.echoCapacity;
      let pips = '';
      for (let i = 0; i < cap; i++) {
        if (i < sim.echoes.length) {
          const settled = Boolean(sim.echoPoses[i]?.finished);
          pips += `<i class="${settled ? 'is-settled' : 'is-live'}"></i>`;
        } else {
          pips += '<i class="is-empty"></i>';
        }
      }
      const pipsEl = document.getElementById('hud-pips');
      if (pipsEl && pipsEl.innerHTML !== pips) pipsEl.innerHTML = pips;
      const parEl = document.getElementById('hud-par');
      if (parEl) parEl.textContent = `par ${level.parEchoes} · max ${cap}`;
    }
  }

  private updateHints(): void {
    const canShow =
      this.settings.showPrompts &&
      this.screen === 'game' &&
      this.overlay === 'none' &&
      !this.completePending;
    const session = this.scene?.getSession();
    if (!canShow || !session) {
      if (!this.hintLayerHidden) {
        this.hintLayerHidden = true;
        this.hintLayer.classList.add('is-hidden');
        for (const h of this.hints) {
          h.active = false;
          h.el.classList.remove('is-on');
        }
      }
      return;
    }
    if (this.hintLayerHidden) {
      this.hintLayerHidden = false;
      this.hintLayer.classList.remove('is-hidden');
    }

    const sim = session.sim;
    const elapsed = sim.elapsed;
    const folds = sim.folds;
    const layerRect = this.frame.getBoundingClientRect();
    const scale = layerRect.width / VIEW_W || 1;
    const p = sim.player;
    const pad = 12;
    const px0 = layerRect.left + (p.x - pad) * scale;
    const px1 = layerRect.left + (p.x + p.w + pad) * scale;
    const py0 = layerRect.top + (p.y - pad) * scale;
    const py1 = layerRect.top + (p.y + p.h + pad) * scale;

    for (const h of this.hints) {
      const d = h.def;
      const on =
        elapsed >= (d.after ?? 0) &&
        folds >= (d.afterFolds ?? 0) &&
        (d.untilFolds === undefined || folds < d.untilFolds);
      if (on !== h.active) {
        h.active = on;
        h.el.classList.toggle('is-on', on);
      }
      if (!on) continue;
      const r = h.el.getBoundingClientRect();
      const overlap = r.right > px0 && r.left < px1 && r.bottom > py0 && r.top < py1;
      if (overlap !== h.nudge) {
        h.nudge = overlap;
        h.el.classList.toggle('is-nudged', overlap);
      }
    }
  }

  private tick(_ts: number): void {
    requestAnimationFrame((t) => this.tick(t));
    const now = performance.now();
    if (this.screen !== 'game') return;
    if (this.overlay === 'intro' && now >= this.introEnd) this.finishIntro();
    if (this.completePending && now >= this.completeAt) this.showComplete();
    if (this.overlay === 'finale' && this.finaleStage === 'verses' && now >= this.finaleDeadline) {
      this.advanceFinale();
    }
    this.updateHud();
    this.updateHints();
  }
}
