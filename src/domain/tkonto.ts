import { ACC, A4T, FULL } from './content';
import { counterText } from './gegenkonto';
import { SKRIPT_TASKS } from './skript';
import type { Item, Row, Side } from './types';

/** Ein Schritt einer T-Konten-Aufgabe: Geschaeftsfall, Abschlussangabe oder GuV-Abschluss. */
export interface A4Step {
  ph: 'gf' | 'ab' | 'guv';
  l: string;
  q: string;
  S: Row[];
  H: Row[];
  n?: string;
}

export interface A4Task {
  id: string;
  t: string;
  /** bestands- oder aufwandsorientiert */
  m: string;
  ctx: string;
  /** Geschaeftsfaelle als HTML-Liste */
  gf: string;
  /**
   * Anfangsbestaende: Konto, Seite, Betrag. pre = schon vorhandener Eintrag (z. B. Jahressumme
   * oder GuV-Posten) mit eigener Beschriftung l – steht von Anfang an im Konto.
   */
  acc: { k: string; s: Side | ''; v: number; l?: string; pre?: boolean }[];
  steps: A4Step[];
  /** erwartete Schlussbestaende (SBK) */
  sb: { k: string; v: number }[];
  /** Gewinn laut GuV (nur wenn die Aufgabe den vollen Erfolg ermittelt) */
  gew?: number;
  /** Abschlussangaben */
  abl: string[];
  /** Gruppe in den Themen (Skript-Kapitel) */
  cat?: string;
  /** kurze Beschreibung */
  sub?: string;
}

/** Klausur-Aufgaben (Uebungen, Alt- und Probeklausuren) – auch fuer die Zufallsklausur. */
export const EXAM_TASKS: A4Task[] = A4T;
export const TASKS: A4Task[] = [...A4T, ...SKRIPT_TASKS];
export const TASK_BY_ID: Record<string, A4Task> = Object.fromEntries(TASKS.map((t) => [t.id, t]));
/** T-Konten in den Themen: alle Skript-Aufgaben und die Uebungsaufgaben auf Klausurniveau (ohne Alt-/Probeklausuren). */
export const PRACTICE_TASKS: A4Task[] = [
  ...SKRIPT_TASKS,
  ...A4T.filter((t) => t.t.startsWith('Übungsaufgabe')).map((t) => ({ ...t, cat: 'Übungsaufgaben auf Klausurniveau' })),
];
/** Gibt es Anfangsbestaende zum selbst Eintragen? */
export const hasEB = (t: A4Task) => t.acc.some((a) => a.s && !a.pre);
/** Kommt das GuV-Konto in der Aufgabe vor? */
const usesGuV = (t: A4Task) => t.acc.some((a) => a.k === '8020') || t.steps.some((st) => [...st.S, ...st.H].some(([k]) => k === '8020'));

export const PHASE_NAME: Record<A4Step['ph'] | 'sb', string> = {
  gf: 'Geschäftsfälle',
  ab: 'Abschlussangaben',
  guv: 'GuV',
  sb: 'Schlussbestände',
};

/** Ein Eintrag in einem T-Konto. step -1 = Anfangsbestand (EBK), -2 = schon vorhanden. */
export interface TEntry {
  label: string;
  v: number;
  step: number;
}

export interface TAccount {
  k: string;
  S: TEntry[];
  H: TEntry[];
}

/** Langer Kontoname wie im Kontenrahmen. */
export const accName = (k: string) => FULL[k] ?? ACC[k]?.name ?? k;

/** Nummer des Geschaeftsfalls, wie man sie ins Konto schreibt: "1)". */
const gfNo = (st: A4Step) => `${st.l.match(/\d+/)?.[0] ?? ''})`;

/** Beschriftung eines Eintrags: Nummer des Geschaeftsfalls und Gegenkonto ("1) Bank", "GuV"). */
export function entryLabel(st: A4Step, side: Side, k: string): string {
  const counter = counterText([...new Set((side === 'S' ? st.H : st.S).map((r) => r[0]).filter((x) => x !== k))]);
  return st.ph === 'gf' ? `${gfNo(st)} ${counter}` : counter;
}

/** Kontenstand nach den ersten `upto` Schritten (withAB = Anfangsbestaende schon eingetragen). */
export function accountsAt(t: A4Task, upto: number, withAB = true): Record<string, TAccount> {
  const A: Record<string, TAccount> = {};
  const get = (k: string) => (A[k] ??= { k, S: [], H: [] });
  for (const a of t.acc) {
    const acc = get(a.k);
    if (a.s && a.pre) acc[a.s].push({ label: a.l ?? '', v: a.v, step: -2 });
    else if (a.s && withAB) acc[a.s].push({ label: 'EBK', v: a.v, step: -1 });
  }
  if (usesGuV(t)) get('8020');
  t.steps.slice(0, upto).forEach((st, i) => {
    for (const [k, v] of st.S) get(k).S.push({ label: entryLabel(st, 'S', k), v, step: i });
    for (const [k, v] of st.H) get(k).H.push({ label: entryLabel(st, 'H', k), v, step: i });
  });
  return A;
}

/** Reihenfolge der Konten: wie in der Aufgabe, neue Konten vor der GuV, SBK nicht als eigenes Konto. */
export function accountOrder(t: A4Task): string[] {
  const o = [...new Set(t.acc.map((a) => a.k))].filter((k) => k !== '8010' && k !== '8020');
  for (const st of t.steps)
    for (const [k] of [...st.S, ...st.H])
      if (k !== '8010' && !o.includes(k)) {
        const g = o.indexOf('8020');
        o.splice(g < 0 ? o.length : g, 0, k);
      }
  if (usesGuV(t) && !o.includes('8020')) o.push('8020');
  return o;
}

export const sum = (e: TEntry[]) => e.reduce((s, x) => s + x.v, 0);

/** Saldo eines Kontos: Seite, auf der er zum Ausgleich steht, und Betrag. */
export function saldoOf(a: TAccount): { side: Side; v: number } {
  const s = sum(a.S);
  const h = sum(a.H);
  return s >= h ? { side: 'H', v: s - h } : { side: 'S', v: h - s };
}

/** Auf welcher Seite steht der Schlussbestand? Aktivkonto: Haben, Passivkonto: Soll. */
export const sbSide = (k: string): Side => (ACC[k]?.type === 'A' ? 'H' : 'S');

/** Schritt als Buchungssatz-Aufgabe fuer die Eingabe. */
export function stepItem(t: A4Task, i: number): Item {
  const st = t.steps[i];
  return {
    id: `a4:${t.id}:${i}`,
    ch: 'A4',
    src: t.t,
    q: st.q,
    ctx: st.ph === 'gf' || !t.abl.length ? undefined : 'Abschlussangaben:\n' + t.abl.map((x) => '• ' + x).join('\n'),
    ask: st.ph === 'guv' ? 'Mehrere Konten auf einer Seite? Über „+ Zeile“ ergänzen.' : undefined,
    S: st.S,
    H: st.H,
    note: st.n && st.n !== st.q ? st.n : undefined,
    lv: 0,
    rows: 2,
  };
}

/** Anfangsbestaende als pruefbare "Buchung": Aktivkonten im Soll, Passivkonten im Haben. */
export function ebItem(t: A4Task): Item {
  return {
    id: `a4:${t.id}:eb`,
    ch: 'A4',
    src: t.t,
    q: 'Übertragen Sie die Anfangsbestände in die Konten.',
    S: t.acc.filter((a) => a.s === 'S' && !a.pre).map((a) => [a.k, a.v] as Row),
    H: t.acc.filter((a) => a.s === 'H' && !a.pre).map((a) => [a.k, a.v] as Row),
    lv: 0,
  };
}

/** Fester Teil der Beschriftung eines eigenen Eintrags: die Nummer des Geschaeftsfalls ("1)"). Das Gegenkonto schreibt man selbst. */
export function postLabel(t: A4Task, i: number | 'eb' | 'sb'): string {
  if (typeof i !== 'number') return '';
  const st = t.steps[i];
  return st.ph === 'gf' ? gfNo(st) : '';
}

/** Alle Konten, die in der Aufgabe vorkommen (fuer die Kontenauswahl). */
export function taskAccounts(t: A4Task): string[] {
  const s = new Set(t.acc.map((a) => a.k));
  for (const st of t.steps) for (const [k] of [...st.S, ...st.H]) s.add(k);
  s.add('8020');
  s.add('8010');
  return [...s];
}

/**
 * Ist der Buchungssatz bei diesem Schritt vorgegeben (dann nur in die Konten eintragen)?
 * Etwa jeder zweite Schritt, je Durchlauf (seed) anders gemischt.
 */
export function isGivenStep(t: A4Task, i: number, seed: number): boolean {
  let h = 2166136261 ^ seed;
  for (const c of `${t.id}:${i}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 100) < 50;
}

/** Phasen mit Schritt-Indizes. */
export function phases(t: A4Task): { ph: A4Step['ph']; idx: number[] }[] {
  return (['gf', 'ab', 'guv'] as const)
    .map((ph) => ({ ph, idx: t.steps.map((s, i) => (s.ph === ph ? i : -1)).filter((i) => i >= 0) }))
    .filter((x) => x.idx.length > 0);
}
