import { ACC, CORE, ITEMS, LEVELS, OQ, WQ, nm } from '../domain/content';
import { GF_ITEMS, gfText } from '../domain/grundfall';
import type { Exercise } from './exercise';

/**
 * Themen-Uebersicht wie im klassischen Trainer: gegliedert nach dem Klausuraufbau.
 * Jedes Thema kennt seine Aufgaben (IDs) und optional Abschnitte fuer die Detailliste.
 */
export interface Section {
  title: string;
  ids: string[];
}

export interface Topic {
  id: string;
  title: string;
  sub: string;
  ids: string[];
  sections: Section[];
  /** Einheit, deren Tipps zum Thema passen */
  tipsUnit: string;
  /** Zusatzaufgaben beim freien Ueben */
  extra?: 'gen0' | 'gen1' | 'gfb';
}

export interface TopicGroup {
  title: string;
  topics: Topic[];
}

/** Nach Quelle gruppieren (z. B. "Folie 93", "Aufgabe 8"), Reihenfolge bleibt. */
function bySource(ids: string[], srcOf: (id: string) => string): Section[] {
  const out: Section[] = [];
  for (const id of ids) {
    const s = srcOf(id);
    const last = out[out.length - 1];
    if (last && last.title === s) last.ids.push(id);
    else out.push({ title: s, ids: [id] });
  }
  return out;
}

const shortSrc = (src: string) => src.split(' · ')[0];

function build(): TopicGroup[] {
  const art = [...CORE].sort().map((k) => 'art:' + k);
  const sh = [...CORE].sort().flatMap((k) => (['A', 'P'].includes(ACC[k].type) ? [`sh:${k}:true`, `sh:${k}:false`] : [`sh:${k}:true`]));
  const klasse = (id: string) => `Kontenklasse ${id.split(':')[1][0]}`;

  const gf = GF_ITEMS.map((x) => 'gf:' + x.it.id);
  const gfSrc = Object.fromEntries(GF_ITEMS.map((x) => ['gf:' + x.it.id, shortSrc(x.it.src)]));

  const wisCats = [...new Set([...WQ.map((q) => q.k), ...OQ.map((q) => q.k)])];
  const wisSections: Section[] = wisCats.map((k) => ({
    title: k,
    ids: [...WQ.filter((q) => q.k === k).map((q) => 'w:' + q.id), ...OQ.filter((q) => q.k === k).map((q) => 'o:' + q.id)],
  }));

  return [
    {
      title: 'Grundlagen',
      topics: [
        { id: 'kontoart', title: 'Kontoart', sub: 'Aktiv, Passiv, Aufwand oder Ertrag?', ids: art, sections: bySource(art, klasse), tipsUnit: 'kontoart' },
        { id: 'sollhaben', title: 'Soll / Haben', sub: 'Auf welche Seite gehört die Buchung?', ids: sh, sections: bySource(sh, klasse), tipsUnit: 'sollhaben' },
      ],
    },
    {
      title: 'A1 · Grundfälle',
      topics: [
        { id: 'grundfaelle', title: 'Bilanzveränderungen', sub: 'Aktivtausch, Passivtausch, Mehrung, Minderung', ids: gf, sections: bySource(gf, (id) => gfSrc[id]), tipsUnit: 'grundfaelle', extra: 'gfb' },
      ],
    },
    {
      title: 'A2 · Wissen',
      topics: [
        { id: 'wissen', title: 'Wissensfragen', sub: 'Auswahl, Rechnen und offene Klausurfragen', ids: wisSections.flatMap((s) => s.ids), sections: wisSections, tipsUnit: 'grundlagen' },
      ],
    },
    {
      title: 'A3 · Buchungssätze',
      topics: LEVELS.map((L, i) => {
        const n = i + 1;
        const items = ITEMS.filter((it) => it.lv === n);
        const ids = items.map((it) => it.id);
        const src = Object.fromEntries(items.map((it) => [it.id, shortSrc(it.src)]));
        return {
          id: `level${n}`,
          title: `Level ${n} · ${L.t}`,
          sub: L.d,
          ids,
          sections: bySource(ids, (id) => src[id]),
          tipsUnit: `level${n}`,
          extra: n === 1 ? 'gen0' : n === 3 ? 'gen1' : undefined,
        };
      }),
    },
  ];
}

export const TOPIC_GROUPS: TopicGroup[] = build();
export const TOPICS: Topic[] = TOPIC_GROUPS.flatMap((g) => g.topics);
export const TOPIC_BY_ID: Record<string, Topic> = Object.fromEntries(TOPICS.map((t) => [t.id, t]));
/** Alle Aufgaben der Uebersicht (ohne Doppelte). */
export const TOPIC_IDS: string[] = [...new Set(TOPICS.flatMap((t) => t.ids))];

/** Kurzer Text fuer die Aufgabenliste. */
export function labelOf(ex: Exercise): string {
  switch (ex.kind) {
    case 'art':
      return nm(ex.k);
    case 'sh': {
      const t = ACC[ex.k].type;
      return `${nm(ex.k)} – ${t === 'W' ? 'Aufwand fällt an' : t === 'E' ? 'Ertrag fällt an' : ex.up ? 'wird mehr' : 'wird weniger'}`;
    }
    case 'gf':
      return gfText(ex.it);
    case 'gfb':
      return 'Welcher Geschäftsfall passt?';
    case 'bs':
      return ex.item.q.split('\n')[0];
    case 'wis':
      return ex.q.q;
    case 'open':
      return ex.q.q;
  }
}
