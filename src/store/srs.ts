/**
 * Wiederholung nach dem Karteikasten-Prinzip (Leitner):
 * richtig beim ersten Versuch -> ein Fach weiter, spaeter wieder dran;
 * falsch -> zurueck in Fach 0, heute nochmal dran.
 */
export interface Card {
  /** Fach 0–6 */
  b: number;
  /** faellig ab Tag (lokale Tagesnummer) */
  d: number;
  /** zuletzt beantwortet (Minuten seit 2026-01-01) */
  t: number;
  /** wie oft gesehen */
  n: number;
  /** wie oft falsch */
  w: number;
}

/** Abstand in Tagen je Fach. */
export const INTERVALS = [0, 1, 3, 7, 16, 35, 90];
export const MAX_BOX = INTERVALS.length - 1;

const EPOCH_MS = Date.UTC(2026, 0, 1);

/** Lokale Tagesnummer (Tage seit 1970 in der Zeitzone des Geraets). */
export function dayNum(date: Date = new Date()): number {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
}

export function minuteNow(now: number = Date.now()): number {
  return Math.max(0, Math.floor((now - EPOCH_MS) / 60_000));
}

export function review(card: Card | undefined, correct: boolean, today: number, minute: number): Card {
  const c: Card = card ? { ...card } : { b: 0, d: today, t: minute, n: 0, w: 0 };
  c.n += 1;
  c.t = minute;
  if (correct) {
    c.b = Math.min(c.b + 1, MAX_BOX);
    c.d = today + INTERVALS[c.b];
  } else {
    c.b = 0;
    c.d = today;
    c.w += 1;
  }
  return c;
}

export const isDue = (c: Card, today: number) => c.n > 0 && c.d <= today;

/** Wie sicher sitzt eine Karte? 0 = neu/falsch … 1 = sehr sicher. */
export const strength = (c: Card | undefined) => (c ? c.b / MAX_BOX : 0);
