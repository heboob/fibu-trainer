import raw from '../data/trainer.json';
import type { A4Task } from './tkonto';
import type { Account, AccType, ChoiceQ, Item, Level, OpenQ, Row } from './types';

interface TrainerData {
  accounts: Record<string, [string, AccType, number]>;
  chapters: [string, string][];
  items: Item[];
  examples: Record<string, string>;
  why: Record<string, string>;
  alias: Record<string, string>;
  full: Record<string, string>;
  levels: Level[];
  wq: ChoiceQ[];
  oq: OpenQ[];
  gfx: Item[];
  gfex: Record<string, [Row, Row, string]>;
  conf: Record<string, [string, string]>;
  pair: Record<string, string>;
  a4t: A4Task[];
  pkd: Record<string, PkdSet>;
}

/** Aufgabe aus den Probeklausuren (Grundfall, offene Frage, Rechnung oder Buchungssatz). */
export interface PkdItem {
  kind: 'gfc' | 'open' | 'num' | 'bs';
  q: string;
  p: number;
  gf?: string;
  sol?: string;
  a?: number;
  S?: Row[];
  H?: Row[];
  note?: string;
}

export interface PkdSet {
  A1: PkdItem[];
  A2: PkdItem[];
  A3: PkdItem[];
  /** Aufgabentext zu A3 */
  ctx3: string;
}

const D = raw as unknown as TrainerData;

export const ACC: Record<string, Account> = {};
for (const [nr, [name, type, core]] of Object.entries(D.accounts)) {
  ACC[nr] = { nr, name, type, core: !!core };
}

/** Kernkonten (ohne Abschlusskonten) – die Basis fuer Kontoart und Soll/Haben. */
export const CORE = Object.values(ACC)
  .filter((a) => a.core && a.type !== 'X')
  .map((a) => a.nr);

export const ITEMS: Item[] = D.items;
export const LEVELS: Level[] = D.levels;
export const WQ: ChoiceQ[] = D.wq;
export const OQ: OpenQ[] = D.oq;
export const WHY = D.why;
export const EXAMPLES = D.examples;
export const ALIAS = D.alias;
export const FULL = D.full;
export const CONF = D.conf;
export const PAIR = D.pair;
export const GFEX = D.gfex;
/** T-Konten-Aufgaben (Klausur A4) */
export const A4T: A4Task[] = D.a4t;
/** Inhalte der Probeklausuren 1 und 2 (A1–A3) */
export const PKD: Record<string, PkdSet> = D.pkd;
export const CHAPTERS: Record<string, string> = Object.fromEntries(D.chapters);

/** Zusatzaufgaben zu den Grundfaellen gehoeren zu Level 1, Kapitel 4. */
export const GFX: Item[] = D.gfx.map((x) => ({ ...x, lv: 1, ch: 'K4' }));

export const BYID: Record<string, Item> = {};
for (const it of [...ITEMS, ...GFX]) BYID[it.id] = it;

export const WQ_BY_ID: Record<string, ChoiceQ> = Object.fromEntries(WQ.map((q) => [q.id, q]));
export const OQ_BY_ID: Record<string, OpenQ> = Object.fromEntries(OQ.map((q) => [q.id, q]));

export const TYP: Record<AccType, string> = {
  A: 'Aktiv',
  P: 'Passiv',
  W: 'Aufwand',
  E: 'Ertrag',
  X: 'Abschlusskonto',
};

/** "2800 Bank" */
export const nm = (k: string) => (ACC[k] ? `${k} ${ACC[k].name}` : k);
/** Langer Name, falls vorhanden ("4400 Verbindlichkeiten aus Lieferungen und Leistungen"). */
export const fullName = (k: string) => `${k} ${FULL[k] ?? ACC[k]?.name ?? ''}`.trim();
