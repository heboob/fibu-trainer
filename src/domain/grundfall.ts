import { ACC, CORE, GFX, ITEMS, TYP, nm } from './content';
import type { AccType, Item } from './types';

export type GF = 'AT' | 'PT' | 'APM' | 'APMi';
export const GF_KEYS: GF[] = ['AT', 'PT', 'APM', 'APMi'];

export const GFN: Record<GF, string> = {
  AT: 'Aktivtausch',
  PT: 'Passivtausch',
  APM: 'Aktiv-Passiv-Mehrung',
  APMi: 'Aktiv-Passiv-Minderung',
};
export const GFS: Record<GF, string> = {
  AT: 'Bilanzsumme bleibt gleich',
  PT: 'Bilanzsumme bleibt gleich',
  APM: 'Bilanzsumme steigt',
  APMi: 'Bilanzsumme sinkt',
};
export const GFA: Record<GF, string> = {
  AT: 'ein Aktivtausch',
  PT: 'ein Passivtausch',
  APM: 'eine Aktiv-Passiv-Mehrung',
  APMi: 'eine Aktiv-Passiv-Minderung',
};

interface Move {
  k: string;
  t: AccType;
  up: boolean;
}

function moves(it: Item): Move[] {
  const m: Move[] = [];
  it.S.forEach(([k]) => { const t = ACC[k].type; m.push({ k, t, up: t === 'A' }); });
  it.H.forEach(([k]) => { const t = ACC[k].type; m.push({ k, t, up: t === 'P' }); });
  return m;
}

const NOT_A_CASE = /^(\d+\)\s*)?(Bilden|Buchen|Buchung|Wie lautet|Nettobuchung|Abschluss|Umbuchung|Schließen|Überweisung der|Rechnungsausgleich|Zahlung eines Lohn|Wie laut|[a-zäöü])/;

/** Welcher Grundfall ist dieser Buchungssatz? null, wenn es keiner der vier ist. */
export function gfClass(it: Item): GF | null {
  if (it.none || !it.S.length || it.lv >= 8 || it.ask) return null;
  if (NOT_A_CASE.test(gfText(it))) return null;
  const all = [...it.S, ...it.H].map((r) => r[0]);
  if (!all.every((k) => (CORE.includes(k) || k === '4200') && ['A', 'P'].includes(ACC[k].type))) return null;
  const m = moves(it);
  const Au = m.some((x) => x.t === 'A' && x.up), Ad = m.some((x) => x.t === 'A' && !x.up);
  const Pu = m.some((x) => x.t === 'P' && x.up), Pd = m.some((x) => x.t === 'P' && !x.up);
  if (Au && Ad && !Pu && !Pd) return 'AT';
  if (Pu && Pd && !Au && !Ad) return 'PT';
  if (Au && Pu && !Ad && !Pd) return 'APM';
  if (Ad && Pd && !Au && !Pu) return 'APMi';
  return null;
}

/** Aufgabentext ohne fuehrende Nummer ("3. Wir kaufen …" -> "Wir kaufen …"). */
export function gfText(it: Item): string {
  return it.q.replace(/^\d+[a-z]?\.\s*/, '');
}

/** ["2800 Bank (Aktivkonto) wird mehr", "2400 Forderungen aLL (Aktivkonto) wird weniger"] */
export function gfExplain(it: Item): string[] {
  return moves(it).map((x) => `${nm(x.k)} (${TYP[x.t]}konto) wird ${x.up ? 'mehr' : 'weniger'}`);
}

/** Alle Geschaeftsfaelle, die eindeutig einer der vier Grundfaelle sind. */
export const GF_ITEMS: { it: Item; gf: GF }[] = [...ITEMS, ...GFX]
  .map((it) => ({ it, gf: gfClass(it) }))
  .filter((x): x is { it: Item; gf: GF } => x.gf !== null);

export const GF_BY_ID: Record<string, { it: Item; gf: GF }> = Object.fromEntries(GF_ITEMS.map((x) => [x.it.id, x]));
