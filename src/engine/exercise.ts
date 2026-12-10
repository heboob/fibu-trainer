import { ACC, BYID, OQ_BY_ID, WQ_BY_ID } from '../domain/content';
import { genBooking, type GenItem } from '../domain/generate';
import { GF_BY_ID, GF_ITEMS, GF_KEYS, type GF } from '../domain/grundfall';
import type { ChoiceQ, Item, OpenQ, Side } from '../domain/types';

export type Exercise =
  | { kind: 'art'; id: string; k: string }
  | { kind: 'sh'; id: string; k: string; up: boolean; sol: Side }
  | { kind: 'gf'; id: string; it: Item; gf: GF }
  | { kind: 'gfb'; id: string; c: GF; opts: { it: Item; gf: GF }[] }
  | { kind: 'bs'; id: string; item: Item | GenItem }
  | { kind: 'wis'; id: string; q: ChoiceQ }
  | { kind: 'open'; id: string; q: OpenQ };

/** Soll oder Haben, wenn Konto k mehr (up) oder weniger wird. */
export function shSolution(k: string, up: boolean): Side {
  const t = ACC[k].type;
  return t === 'A' || t === 'W' ? (up ? 'S' : 'H') : up ? 'H' : 'S';
}

/**
 * Baut eine Uebung aus ihrer ID. Die IDs sind dieselben wie im alten Trainer,
 * damit alter Fortschritt uebernommen werden kann:
 * art:2800 · sh:2800:true · gf:F58-1 · w:rw1 · o:g1 · <Item-ID>
 */
export function fromId(id: string): Exercise | null {
  if (id.startsWith('art:')) {
    const k = id.slice(4);
    return ACC[k] ? { kind: 'art', id, k } : null;
  }
  if (id.startsWith('sh:')) {
    const [, k, u] = id.split(':');
    if (!ACC[k]) return null;
    const up = u === 'true';
    return { kind: 'sh', id, k, up, sol: shSolution(k, up) };
  }
  if (id.startsWith('gf:')) {
    const x = GF_BY_ID[id.slice(3)];
    return x ? { kind: 'gf', id, it: x.it, gf: x.gf } : null;
  }
  if (id.startsWith('w:')) {
    const q = WQ_BY_ID[id.slice(2)];
    return q ? { kind: 'wis', id, q } : null;
  }
  if (id.startsWith('o:')) {
    const q = OQ_BY_ID[id.slice(2)];
    return q ? { kind: 'open', id, q } : null;
  }
  const item = BYID[id];
  return item ? { kind: 'bs', id, item } : null;
}

/**
 * Wird diese Uebung als Karteikarte gespeichert? Nein bei Zufallsaufgaben (g:, gfb, gfx:)
 * und T-Konten-Schritten (a4:) – die haben ihren eigenen Stand.
 */
export const isTracked = (id: string) => !/^(g:|gfb|gfx:|a4:)/.test(id);

export function makeGenBooking(ust: boolean): Exercise {
  const item = genBooking(ust);
  return { kind: 'bs', id: item.id, item };
}

/** "Welcher Geschaeftsfall ist ein Aktivtausch?" – vier Faelle zur Auswahl. */
export function makeGfb(r: () => number = Math.random): Exercise {
  const c = GF_KEYS[Math.floor(r() * 4)];
  const opts = GF_KEYS.map((g) => {
    const pool = GF_ITEMS.filter((x) => x.gf === g);
    return pool[Math.floor(r() * pool.length)];
  }).sort(() => r() - 0.5);
  return { kind: 'gfb', id: 'gfb', c, opts };
}
