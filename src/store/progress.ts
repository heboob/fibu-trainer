import { useSyncExternalStore } from 'react';
import { LESSONS } from '../engine/course';
import { isTracked } from '../engine/exercise';
import { dayNum, isDue, minuteNow, review, type Card } from './srs';

export interface LessonRec {
  /** wie oft abgeschlossen */
  n: number;
  /** beste Genauigkeit 0–1 */
  acc: number;
  /** zuletzt (Minuten) */
  t: number;
}

export interface Settings {
  /** Kontenbank (Vorschlaege) bei Buchungssaetzen zeigen */
  bank: boolean;
  /** Tagesziel in XP */
  goal: number;
}

export interface Progress {
  v: 1;
  cards: Record<string, Card>;
  lessons: Record<string, LessonRec>;
  /** Tagesnummer -> XP */
  xp: Record<string, number>;
  /** Fehlerkategorie -> Anzahl */
  err: Record<string, number>;
  /** Einheiten, deren Tipps schon gezeigt wurden */
  tips: Record<string, 1>;
  best: number;
  settings: Settings;
  /** alter Trainer schon uebernommen */
  old?: 1;
}

const KEY = 'fibu-app-v1';
const OLD_KEY = 'fibu-trainer-v1';

export const XP_LESSON = 10;
export const XP_PERFECT = 5;

export function emptyProgress(): Progress {
  return {
    v: 1,
    cards: {},
    lessons: {},
    xp: {},
    err: {},
    tips: {},
    best: 0,
    settings: { bank: true, goal: 20 },
  };
}

function readStorage(key: string): unknown {
  try {
    const s = localStorage.getItem(key);
    return s ? JSON.parse(s) : null;
  } catch {
    return null;
  }
}

function load(): Progress {
  const raw = readStorage(KEY) as Partial<Progress> | null;
  const base = emptyProgress();
  if (!raw || raw.v !== 1) return importOld(base);
  return {
    ...base,
    ...raw,
    settings: { ...base.settings, ...(raw.settings ?? {}) },
  } as Progress;
}

/**
 * Uebernimmt den Stand aus dem alten Einzel-HTML-Trainer (gleiche Webadresse,
 * gleicher Browser-Speicher). Die Aufgaben-IDs sind identisch.
 */
export function importOld(p: Progress): Progress {
  const old = readStorage(OLD_KEY) as { done?: Record<string, 0 | 1>; wc?: Record<string, number>; err?: Record<string, number> } | null;
  if (!old?.done) return { ...p, old: 1 };
  const today = dayNum();
  const t = minuteNow();
  const cards: Record<string, Card> = { ...p.cards };
  for (const [id, v] of Object.entries(old.done)) {
    if (!isTracked(id) || cards[id]) continue;
    const w = old.wc?.[id] ?? 0;
    cards[id] = v === 1 ? { b: 1, d: today + 1, t, n: 1, w } : { b: 0, d: today, t, n: 1, w: Math.max(1, w) };
  }
  const lessons = { ...p.lessons };
  for (const l of LESSONS) {
    const ids = l.pool.filter(isTracked);
    if (!ids.length || lessons[l.id]) continue;
    const acc = ids.filter((id) => old.done![id] === 1).length / ids.length;
    if (acc >= 0.7) lessons[l.id] = { n: 1, acc, t };
  }
  const err = { ...p.err };
  for (const [k, v] of Object.entries(old.err ?? {})) err[k] = Math.max(err[k] ?? 0, v);
  return { ...p, cards, lessons, err, old: 1 };
}

// ---------- Store ----------

let state: Progress = typeof localStorage === 'undefined' ? emptyProgress() : load();
const listeners = new Set<() => void>();

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* Speicher voll oder gesperrt – App laeuft trotzdem weiter */
  }
}

function commit(next: Progress) {
  state = next;
  save();
  listeners.forEach((l) => l());
}

export function getProgress(): Progress {
  return state;
}

export function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useProgress(): Progress {
  return useSyncExternalStore(subscribe, getProgress, getProgress);
}

if (typeof window !== 'undefined') {
  // Zweiter Tab hat gespeichert -> uebernehmen.
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) {
      state = load();
      listeners.forEach((l) => l());
    }
  });
  if (!readStorage(KEY)) save();
  // Browser bitten, den Speicher nicht automatisch zu leeren (wichtig fuer iOS).
  navigator.storage?.persist?.().catch(() => {});
}

// ---------- Aktionen ----------

/** Erste Antwort auf eine Uebung in einer Lektion. */
export function recordAnswer(id: string, correct: boolean, cat?: string) {
  const s = state;
  const next: Progress = { ...s };
  if (isTracked(id)) next.cards = { ...s.cards, [id]: review(s.cards[id], correct, dayNum(), minuteNow()) };
  if (!correct && cat) next.err = { ...s.err, [cat]: (s.err[cat] ?? 0) + 1 };
  commit(next);
}

/**
 * Lektion, Wiederholung oder freie Uebung abgeschlossen. Gibt die verdienten XP zurueck.
 * Kurze Runden (unter 5 Aufgaben) geben 2 XP je Aufgabe statt der vollen 10.
 */
export function completeLesson(lessonId: string | null, accuracy: number, size = 10): number {
  const s = state;
  const gained = size < 5 ? 2 * Math.max(1, size) : XP_LESSON + (accuracy >= 0.999 ? XP_PERFECT : 0);
  const day = String(dayNum());
  const next: Progress = { ...s, xp: { ...s.xp, [day]: (s.xp[day] ?? 0) + gained } };
  if (lessonId) {
    const old = s.lessons[lessonId];
    next.lessons = {
      ...s.lessons,
      [lessonId]: { n: (old?.n ?? 0) + 1, acc: Math.max(old?.acc ?? 0, accuracy), t: minuteNow() },
    };
  }
  next.best = Math.max(s.best, streakOf(next).days);
  commit(next);
  return gained;
}

export function markTipsSeen(unitId: string) {
  if (state.tips[unitId]) return;
  commit({ ...state, tips: { ...state.tips, [unitId]: 1 } });
}

export function updateSettings(patch: Partial<Settings>) {
  commit({ ...state, settings: { ...state.settings, ...patch } });
}

export function resetProgress() {
  commit({ ...emptyProgress(), settings: state.settings, old: 1 });
}

export function replaceProgress(p: Progress) {
  commit({ ...p, settings: state.settings });
}

// ---------- Auswertungen ----------

export interface Streak {
  days: number;
  /** heute schon gelernt? */
  today: boolean;
}

export function streakOf(p: Progress, today = dayNum()): Streak {
  const active = (d: number) => (p.xp[String(d)] ?? 0) > 0;
  const doneToday = active(today);
  let d = doneToday ? today : today - 1;
  let days = 0;
  while (active(d)) {
    days++;
    d--;
  }
  return { days, today: doneToday };
}

export const xpToday = (p: Progress, today = dayNum()) => p.xp[String(today)] ?? 0;
export const xpTotal = (p: Progress) => Object.values(p.xp).reduce((a, b) => a + b, 0);

/** Faellige Uebungen fuer die Wiederholung, wichtigste zuerst. */
export function dueIds(p: Progress, today = dayNum()): string[] {
  return Object.entries(p.cards)
    .filter(([, c]) => isDue(c, today))
    .sort(([, a], [, b]) => a.b - b.b || b.w - a.w || a.d - b.d)
    .map(([id]) => id);
}

// ---------- Uebersicht: was kann ich? ----------

/** ok = letzte Antwort richtig, bad = letzte Antwort falsch, open = noch nie bearbeitet. */
export type Status = 'ok' | 'bad' | 'open';

export function statusOf(p: Progress, id: string): Status {
  const c = p.cards[id];
  if (!c || c.n === 0) return 'open';
  return c.b > 0 ? 'ok' : 'bad';
}

/** Sitzt sicher = mindestens dreimal hintereinander richtig (Fach 3+). */
export const SOLID_BOX = 3;

export interface Stats {
  ok: number;
  bad: number;
  open: number;
  solid: number;
  total: number;
}

export function statsOf(p: Progress, ids: string[]): Stats {
  const s: Stats = { ok: 0, bad: 0, open: 0, solid: 0, total: ids.length };
  for (const id of ids) {
    const st = statusOf(p, id);
    s[st]++;
    if ((p.cards[id]?.b ?? 0) >= SOLID_BOX) s.solid++;
  }
  return s;
}

/**
 * Aufgaben fuer freies Ueben aus einem Thema: Fehler zuerst, dann Neues,
 * dann was am wenigsten sicher sitzt. Reihenfolge danach wie im Skript.
 */
export function pickPractice(p: Progress, ids: string[], n = 10, r: () => number = Math.random): string[] {
  const score = (id: string) => {
    const c = p.cards[id];
    const st = statusOf(p, id);
    if (st === 'bad') return 4 + Math.min(c!.w, 4);
    if (st === 'open') return 3;
    return 2 / (1 + c!.b);
  };
  const picked = ids
    .map((id, i) => ({ id, i, s: score(id) + r() * 1.5 }))
    .sort((a, b) => b.s - a.s)
    .slice(0, n);
  return picked.sort((a, b) => a.i - b.i).map((x) => x.id);
}

/** Uebungen, die zuletzt falsch waren. */
export function mistakeIds(p: Progress): string[] {
  return Object.entries(p.cards)
    .filter(([, c]) => c.b === 0 && c.w > 0)
    .sort(([, a], [, b]) => b.t - a.t)
    .map(([id]) => id);
}

// ---------- Zusammenfuehren (Geraetewechsel) ----------

/** Fuehrt zwei Staende zusammen: je Aufgabe gewinnt die zuletzt beantwortete. */
export function mergeProgress(a: Progress, b: Progress): Progress {
  const cards: Record<string, Card> = { ...a.cards };
  for (const [id, c] of Object.entries(b.cards)) {
    const o = cards[id];
    if (!o || c.t > o.t || (c.t === o.t && c.n > o.n)) cards[id] = c;
  }
  const lessons: Record<string, LessonRec> = { ...a.lessons };
  for (const [id, l] of Object.entries(b.lessons)) {
    const o = lessons[id];
    lessons[id] = o ? { n: Math.max(o.n, l.n), acc: Math.max(o.acc, l.acc), t: Math.max(o.t, l.t) } : l;
  }
  const xp: Record<string, number> = { ...a.xp };
  for (const [d, v] of Object.entries(b.xp)) xp[d] = Math.max(xp[d] ?? 0, v);
  const err: Record<string, number> = { ...a.err };
  for (const [k, v] of Object.entries(b.err)) err[k] = Math.max(err[k] ?? 0, v);
  const merged: Progress = { ...a, cards, lessons, xp, err, tips: { ...a.tips, ...b.tips } };
  merged.best = Math.max(a.best, b.best, streakOf(merged).days);
  return merged;
}
