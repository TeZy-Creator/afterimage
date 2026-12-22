import type { PersistedProgress, PersistedSettings, LevelRecord } from './types';

const PROGRESS_KEY = 'afterimage.progress.v1';
const SETTINGS_KEY = 'afterimage.settings.v1';
const LEVEL_COUNT = 8;
const GRADES = new Set(['LUCID', 'ATTUNED', 'DRIFTING', 'FRACTURED']);

export const DEFAULT_SETTINGS: PersistedSettings = {
  music: 0.72,
  sfx: 0.8,
  screenShake: true,
  reducedMotion: false,
  showPrompts: true,
  muted: false,
};

export const DEFAULT_PROGRESS: PersistedProgress = {
  unlocked: 1,
  records: {},
  completed: false,
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return structuredClone(fallback);
    const parsed = JSON.parse(raw) as Partial<T>;
    return { ...fallback, ...parsed };
  } catch {
    return structuredClone(fallback);
  }
}

export function loadSettings(): PersistedSettings {
  const s = readJson<PersistedSettings>(SETTINGS_KEY, DEFAULT_SETTINGS);
  s.music = Math.min(1, Math.max(0, Number(s.music) || 0));
  s.sfx = Math.min(1, Math.max(0, Number(s.sfx) || 0));
  s.screenShake = Boolean(s.screenShake);
  s.reducedMotion = Boolean(s.reducedMotion);
  s.showPrompts = Boolean(s.showPrompts);
  s.muted = Boolean(s.muted);
  return s;
}

export function saveSettings(s: PersistedSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* storage can be unavailable in private iframes; the game still runs */
  }
}

function sanitizeRecord(raw: unknown): LevelRecord | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Partial<LevelRecord>;
  const bestScore = Number(r.bestScore);
  const bestTime = Number(r.bestTime);
  if (!Number.isFinite(bestScore) || !Number.isFinite(bestTime)) return null;
  return {
    bestScore: Math.min(1000, Math.max(0, Math.round(bestScore))),
    bestTime: Math.max(0, bestTime),
    grade: typeof r.grade === 'string' && GRADES.has(r.grade) ? r.grade : 'FRACTURED',
    completed: Boolean(r.completed),
  };
}

export function loadProgress(): PersistedProgress {
  const p = readJson<PersistedProgress>(PROGRESS_KEY, DEFAULT_PROGRESS);
  p.unlocked = Math.min(LEVEL_COUNT, Math.max(1, Math.floor(Number(p.unlocked) || 1)));
  const raw: unknown = p.records;
  const source: Record<string, unknown> =
    raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const records: Record<number, LevelRecord> = {};
  for (let id = 1; id <= LEVEL_COUNT; id++) {
    const rec = sanitizeRecord(source[String(id)]);
    if (rec) records[id] = rec;
  }
  p.records = records;
  p.completed = Boolean(p.completed);
  return p;
}

export function saveProgress(p: PersistedProgress): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(p));
  } catch {
    /* ignore */
  }
}

export function mergeLevelRecord(
  progress: PersistedProgress,
  levelId: number,
  stats: { total: number; timeSec: number; grade: string },
): { progress: PersistedProgress; newBest: boolean; unlockedNext: boolean } {
  const prev: LevelRecord | undefined = progress.records[levelId];
  const newBest = !prev || stats.total > prev.bestScore;
  const record: LevelRecord = {
    bestScore: Math.max(prev?.bestScore ?? 0, stats.total),
    bestTime: prev?.completed ? Math.min(prev.bestTime, stats.timeSec) : stats.timeSec,
    grade: newBest ? stats.grade : prev?.grade ?? stats.grade,
    completed: true,
  };
  const next = structuredClone(progress);
  next.records[levelId] = record;
  const nextId = Math.min(8, levelId + 1);
  const unlockedNext = nextId > progress.unlocked && levelId < 8;
  next.unlocked = Math.max(next.unlocked, nextId);
  if (levelId === 8) next.completed = true;
  saveProgress(next);
  return { progress: next, newBest, unlockedNext };
}
