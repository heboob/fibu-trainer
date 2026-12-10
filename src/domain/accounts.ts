import { ACC, ALIAS, FULL, TYP } from './content';
import { norm } from './format';
import type { Side } from './types';

export const SIDE: Record<Side, string> = { S: 'Soll', H: 'Haben' };

export const KONTOWORT: Record<string, string> = {
  A: 'Aktivkonto',
  P: 'Passivkonto',
  W: 'Aufwandskonto',
  E: 'Ertragskonto',
  X: 'Abschlusskonto',
};

/** Warum steht Konto k auf dieser Seite? ("Aktivkonto wird mehr, deshalb Soll") */
export function why(k: string, side: Side): string {
  const t = ACC[k]?.type;
  if (!t) return SIDE[side];
  if (t === 'X') return side === 'S' ? 'Abschlusskonto, nimmt hier den Saldo auf' : 'Abschlusskonto, gibt hier den Saldo ab';
  const up = (t === 'A' || t === 'W') === (side === 'S');
  const was =
    t === 'W' ? (up ? 'Aufwand entsteht' : 'Aufwand wird weniger')
      : t === 'E' ? (up ? 'Ertrag entsteht' : 'Ertrag wird weniger')
        : `${TYP[t]}konto wird ${up ? 'mehr' : 'weniger'}`;
  return `${was}, deshalb ${SIDE[side]}`;
}

interface Indexed {
  nr: string;
  words: string[];
}

const INDEX: Indexed[] = Object.keys(ACC).map((nr) => ({
  nr,
  words: norm(`${ACC[nr].name} ${FULL[nr] ?? ''} ${ALIAS[nr] ?? ''}`).split(' ').filter(Boolean),
}));

/**
 * Sucht Konten nach Nummer, Name oder ueblicher Abkuerzung (z. B. "vst", "ust", "verb").
 * Ergebnis nach Trefferguete sortiert.
 */
export function searchAccounts(query: string, limit = 8): string[] {
  const q = norm(query);
  if (!q) return [];
  const terms = q.split(' ');
  const scored: [string, number][] = [];
  for (const { nr, words } of INDEX) {
    let score = 0;
    if (nr === q) score = 100;
    else if (/^\d+$/.test(q) && nr.startsWith(q)) score = 80 - (nr.length - q.length);
    else {
      let all = true;
      let s = 0;
      for (const t of terms) {
        if (/^\d+$/.test(t) && nr.startsWith(t)) { s += 30; continue; }
        const exact = words.some((w) => w === t);
        const pre = words.some((w) => w.startsWith(t));
        const inc = !pre && t.length >= 3 && words.some((w) => w.includes(t));
        if (exact) s += 25;
        else if (pre) s += 18;
        else if (inc) s += 8;
        else { all = false; break; }
      }
      if (all) score = s - nr.length * 0.01 - (ACC[nr].core ? 0 : 2);
    }
    if (score > 0) scored.push([nr, score]);
  }
  return scored.sort((a, b) => b[1] - a[1]).slice(0, limit).map(([nr]) => nr);
}
