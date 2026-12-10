/** A = Aktiv, P = Passiv, W = Aufwand, E = Ertrag, X = Abschlusskonto */
export type AccType = 'A' | 'P' | 'W' | 'E' | 'X';
export type Side = 'S' | 'H';

/** Eine Zeile eines Buchungssatzes: [Kontonummer, Betrag]. */
export type Row = [string, number];

/** Buchungssatz-Aufgabe aus Folien, Uebungsblaettern oder Klausuren. */
export interface Item {
  id: string;
  ch: string;
  src: string;
  q: string;
  ctx?: string;
  S: Row[];
  H: Row[];
  note?: string;
  lv: number;
  /** Alternativ erlaubte Konten: {gewollt: [erlaubt, ...]} */
  alt?: Record<string, string[]>;
  ask?: string;
  none?: number;
  rows?: number;
  /** eigenstaendige Aufgabe trotz gemeinsamer Ausgangslage (darf einzeln gemischt werden) */
  loose?: boolean;
}

export interface Level {
  t: string;
  d: string;
  rules: string[];
  ex: [string, Row[], Row[]];
  worked?: string;
}

/** Auswahl- oder Zahlenfrage. */
export interface ChoiceQ {
  id: string;
  k: string;
  q: string;
  o?: string[];
  a: number;
  h: string;
  e: string;
  t?: 'num';
  u?: string;
}

/** Offene Frage mit Musterloesung (HTML). */
export interface OpenQ {
  id: string;
  k: string;
  p: number;
  q: string;
  sol: string;
}

export interface Account {
  nr: string;
  name: string;
  type: AccType;
  core: boolean;
}
