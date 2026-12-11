import { useSyncExternalStore } from 'react';
import { buildExam, scoreExam, type Answer, type ExamItem } from '../domain/exam';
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

/** Stand einer T-Konten-Aufgabe (A4). */
export interface A4State {
  /** naechster Schritt (= Anzahl gebuchter Schritte) */
  pos: number;
  /** Schritte, die beim ersten Versuch richtig waren */
  ok: number[];
  /** Schritte, die beim ersten Versuch falsch waren */
  bad: number[];
  /** Ergebnis Schlussbestaende: [richtig, Anzahl] */
  sb?: [number, number];
  /** zuletzt (Minuten) */
  t: number;
  /** Mischung dieses Durchlaufs: welche Buchungssaetze vorgegeben sind */
  g?: number;
  /** Anfangsbestaende selbst eingetragen */
  eb?: 1;
}

/** Laufende (oder gerade abgegebene) Klausur. */
export interface ExamRun {
  def: string;
  /** Startzeit (ms) */
  start: number;
  items: ExamItem[];
  ans: Record<number, Answer>;
  /** Abgabezeit (ms) */
  end?: number;
}

/** Ergebnis einer abgegebenen Klausur. */
export interface ExamResult {
  def: string;
  ts: number;
  pts: number;
  max: number;
  grade: string;
  parts: Record<string, [number, number]>;
}

/** Darstellung der T-Konten: Tabelle wie in der Klausur oder T-Konten wie auf den Folien. */
export type TView = 'table' | 'tkonto';

/** Hell, dunkel oder wie im Geraet eingestellt. */
export type Theme = 'system' | 'light' | 'dark';

export interface Settings {
  /** Kontenbank (Vorschlaege) bei Buchungssaetzen zeigen */
  bank: boolean;
  /** Tagesziel in XP */
  goal: number;
  tview: TView;
  theme: Theme;
  /** einmalige Umstellung auf T-Konten-Karten (seit dem Umbau nach dem DHBW-Trainer) */
  tv2?: number;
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
  /** T-Konten-Aufgaben: Aufgaben-ID -> Stand */
  a4: Record<string, A4State>;
  /** laufende oder zuletzt abgegebene Klausur */
  examRun?: ExamRun | null;
  /** Klausur-Ergebnisse */
  exams: ExamResult[];
  /** alter Trainer schon uebernommen */
  old?: 1;
  /** T-Konten aus dem alten Trainer schon uebernommen */
  oldA4?: 1;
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
    settings: { bank: true, goal: 20, tview: 'tkonto', theme: 'system', tv2: 1 },
    a4: {},
    exams: [],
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
  if (!raw || raw.v !== 1) return importOldA4(importOld(base));
  const p = {
    ...base,
    ...raw,
    settings: { ...base.settings, ...(raw.settings ?? {}), ...(raw.settings?.tv2 ? {} : { tview: 'tkonto' as TView, tv2: 1 }) },
    a4: raw.a4 ?? {},
    exams: raw.exams ?? [],
  } as Progress;
  // Aeltere Staende: falsch uebernommene T-Konten-Karten entfernen, T-Konten nachtraeglich uebernehmen.
  if (!p.oldA4) {
    p.cards = Object.fromEntries(Object.entries(p.cards).filter(([id]) => isTracked(id)));
    return importOldA4(p);
  }
  return p;
}

/** T-Konten-Stand aus dem alten Trainer: Position, Ergebnisse je Schritt, Schlussbestaende. */
export function importOldA4(p: Progress): Progress {
  const old = readStorage(OLD_KEY) as {
    done?: Record<string, 0 | 1>;
    a4?: { pos?: Record<string, number>; sbs?: Record<string, [number, number]> };
  } | null;
  if (!old?.a4?.pos && !old?.done) return { ...p, oldA4: 1 };
  const a4 = { ...p.a4 };
  const t = minuteNow();
  const ids = new Set([...Object.keys(old.a4?.pos ?? {}), ...Object.keys(old.done ?? {}).filter((k) => k.startsWith('a4:')).map((k) => k.split(':')[1])]);
  for (const task of ids) {
    if (a4[task]) continue;
    const ok: number[] = [];
    const bad: number[] = [];
    for (const [k, v] of Object.entries(old.done ?? {})) {
      const m = /^a4:([^:]+):(\d+)$/.exec(k);
      if (m && m[1] === task) (v === 1 ? ok : bad).push(+m[2]);
    }
    a4[task] = { pos: old.a4?.pos?.[task] ?? 0, ok, bad, sb: old.a4?.sbs?.[task], t };
  }
  return { ...p, a4, oldA4: 1 };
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

// ---------- T-Konten (A4) ----------

const a4Of = (task: string): A4State => state.a4[task] ?? { pos: 0, ok: [], bad: [], t: minuteNow() };

function setA4(task: string, s: A4State, extra: Partial<Progress> = {}) {
  commit({ ...state, ...extra, a4: { ...state.a4, [task]: { ...s, t: minuteNow() } } });
}

/** Erster Versuch eines Schritts ausgewertet. */
export function a4First(task: string, step: number, ok: boolean, cat?: string) {
  const s = a4Of(task);
  if (s.ok.includes(step) || s.bad.includes(step)) return;
  const err = !ok && cat ? { err: { ...state.err, [cat]: (state.err[cat] ?? 0) + 1 } } : {};
  setA4(task, { ...s, ok: ok ? [...s.ok, step] : s.ok, bad: ok ? s.bad : [...s.bad, step] }, err);
}

/** Schritt gebucht – weiter zum naechsten. */
export function a4Advance(task: string, pos: number) {
  const s = a4Of(task);
  if (pos > s.pos) setA4(task, { ...s, pos });
}

export function a4SetSB(task: string, sb: [number, number]) {
  setA4(task, { ...a4Of(task), sb });
}

const newSeed = () => 1 + Math.floor(Math.random() * 1_000_000);

/** Aufgabe zum ersten Mal geoeffnet: Mischung fuer diesen Durchlauf festlegen. */
export function a4Init(task: string) {
  const s = state.a4[task];
  if (s?.g) return;
  setA4(task, { ...(s ?? { pos: 0, ok: [], bad: [], t: minuteNow() }), g: s ? 1 : newSeed() });
}

/** Anfangsbestaende sind eingetragen. */
export function a4SetEB(task: string) {
  setA4(task, { ...a4Of(task), eb: 1 });
}

/** Aufgabe von vorn beginnen – mit neuer Mischung. */
export function a4Reset(task: string) {
  setA4(task, { pos: 0, ok: [], bad: [], t: minuteNow(), g: newSeed() });
}

// ---------- Klausuren ----------

/** Neue Klausur starten (Zufallsklausur: neu gemischt). Ersetzt eine laufende. */
export function examStart(def: string) {
  commit({ ...state, examRun: { def, start: Date.now(), items: buildExam(def), ans: {} } });
}

export function examAnswer(i: number, a: Answer) {
  const r = state.examRun;
  if (!r || r.end) return;
  commit({ ...state, examRun: { ...r, ans: { ...r.ans, [i]: a } } });
}

/** Abgeben: bewerten, Ergebnis speichern, XP. */
export function examSubmit() {
  const r = state.examRun;
  if (!r || r.end) return;
  const end = Date.now();
  const s = scoreExam(r.def, r.items, r.ans);
  const res: ExamResult = { def: r.def, ts: end, pts: s.pts, max: s.max, grade: s.grade.text, parts: s.parts };
  commit({ ...state, examRun: { ...r, end }, exams: [...state.exams, res].slice(-50) });
  // XP und Serie nur, wenn wirklich etwas geschafft wurde
  if (s.pts > 0) completeLesson(null, s.pts / s.max, 10);
}

/** Offene Frage nach der Abgabe selbst bewerten – Ergebnis passt sich an. */
export function examSelfRate(i: number, self: 0 | 1 | 2) {
  const r = state.examRun;
  if (!r || !r.end) return;
  const a = r.ans[i];
  const ans = { ...r.ans, [i]: { kind: 'open' as const, text: a?.kind === 'open' ? a.text : '', self } };
  const s = scoreExam(r.def, r.items, ans);
  const exams = state.exams.map((e) => (e.ts === r.end ? { ...e, pts: s.pts, grade: s.grade.text, parts: s.parts } : e));
  commit({ ...state, examRun: { ...r, ans }, exams });
}

export function examDiscard() {
  commit({ ...state, examRun: null });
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
    .filter(([id, c]) => isTracked(id) && isDue(c, today))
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
  // T-Konten: der weiter fortgeschrittene Stand gewinnt (bei Gleichstand der neuere).
  const a4: Record<string, A4State> = { ...a.a4 };
  for (const [id, s] of Object.entries(b.a4 ?? {})) {
    const o = a4[id];
    const rank = (x: A4State) => (x.sb ? 1e6 : 0) + x.pos;
    if (!o || rank(s) > rank(o) || (rank(s) === rank(o) && s.t > o.t)) a4[id] = s;
  }
  // Klausur-Ergebnisse: beide Listen zusammen, doppelte (gleiche Abgabezeit) nur einmal
  const exams = [...(a.exams ?? []), ...(b.exams ?? []).filter((e) => !(a.exams ?? []).some((x) => x.ts === e.ts))].sort((x, y) => x.ts - y.ts).slice(-50);
  const merged: Progress = { ...a, cards, lessons, xp, err, a4, exams, tips: { ...a.tips, ...b.tips } };
  merged.best = Math.max(a.best, b.best, streakOf(merged).days);
  return merged;
}
