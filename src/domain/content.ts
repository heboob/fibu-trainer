import raw from '../data/trainer.json';
import { ASK, CTX, LOOSE, PKD_Q, Q, humanNote, stepText, tidy } from '../data/wording';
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

// Fuer Folie 84/85 (Vermittlungsprovision) – fehlt in den Daten des alten Trainers
ACC['5410'] ??= { nr: '5410', name: 'Provisionserträge', type: 'E', core: false };

/** Kernkonten (ohne Abschlusskonten) – die Basis fuer Kontoart und Soll/Haben. */
export const CORE = Object.values(ACC)
  .filter((a) => a.core && a.type !== 'X')
  .map((a) => a.nr);

/** Lesbare Texte (data/wording.ts) ueber die Rohdaten legen. */
const byId = Object.fromEntries(D.items.map((i) => [i.id, i]));
const ctxNew = new Map<string, string>(Object.entries(CTX).flatMap(([id, t]) => (byId[id]?.ctx ? [[byId[id].ctx!, t]] : [])));
const looseCtx = new Set(LOOSE.map((id) => byId[id]?.ctx).filter(Boolean));
export const ITEMS: Item[] = D.items.map((i) => ({
  ...i,
  q: Q[i.id] ?? tidy(i.q),
  ctx: i.ctx ? (ctxNew.get(i.ctx) ?? tidy(i.ctx)) : i.ctx,
  ask: ASK[i.id] ?? (i.ask ? tidy(i.ask) : i.ask),
  note: i.note ? tidy(i.note) : i.note,
  loose: i.ctx && looseCtx.has(i.ctx) ? true : undefined,
}));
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
export const A4T: A4Task[] = D.a4t.map((t) => ({
  ...t,
  ctx: tidy(t.ctx),
  // Abschlussangaben stehen schon in t.abl – nicht doppelt anzeigen
  gf: tidy(t.gf.replace(/\s*<p><b>Abschlussangaben:<\/b><\/p>[\s\S]*$/, '')),
  abl: t.abl.map(tidy),
  // Notiz nur behalten, wenn sie etwas Neues sagt (Zahlen) – sonst wiederholt sie nur die Aufgabe
  steps: t.steps.map((st) => ({ ...st, q: stepText(st.q), n: st.n && st.n !== st.q && /\d\.\d{3}/.test(st.n) ? humanNote(tidy(st.n)) : undefined })),
}));
/** Inhalte der Probeklausuren 1 und 2 (A1–A3) */
export const PKD: Record<string, PkdSet> = Object.fromEntries(
  Object.entries(D.pkd).map(([k, f]) => [
    k,
    {
      ...f,
      ctx3: tidy(f.ctx3),
      A1: f.A1.map((o) => ({ ...o, q: tidy(o.q) })),
      A2: f.A2.map((o) => ({ ...o, q: tidy(o.q) })),
      A3: f.A3.map((o, j) => ({ ...o, q: PKD_Q[`${k}#${j}`] ?? tidy(o.q), note: o.note ? tidy(o.note) : o.note })),
    },
  ]),
);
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
