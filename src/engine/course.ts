import { ACC, CORE, ITEMS, LEVELS, OQ, WQ } from '../domain/content';
import { GF_ITEMS } from '../domain/grundfall';
import type { Row } from '../domain/types';
import { chunks, seeded, shuffle } from './random';

export interface Tips {
  /** Einleitung (HTML) */
  intro?: string;
  /** Regeln (HTML) */
  rules: string[];
  /** Durchgerechnetes Beispiel (HTML) */
  worked?: string;
  example?: { text: string; S: Row[]; H: Row[] };
  /** Spezielle Tabellen */
  table?: 'sollhaben' | 'grundfaelle';
}

export interface Lesson {
  id: string;
  unitId: string;
  /** 0-basiert innerhalb der Einheit */
  idx: number;
  pool: string[];
  /** Zusatzuebungen, die bei jedem Start neu erzeugt werden */
  extra?: 'gen0' | 'gen1' | 'gfb';
  /** Reihenfolge mischen? (bei reinen Auswahl-Lektionen) */
  shuffle?: boolean;
}

export interface Unit {
  id: string;
  /** Kurzlabel: "Einheit 3" */
  no: number;
  title: string;
  sub: string;
  tips: Tips;
  lessons: Lesson[];
}

const wq = (cats: string[]) => WQ.filter((q) => cats.includes(q.k)).map((q) => 'w:' + q.id);
const oq = (ids: string[]) => OQ.filter((q) => ids.includes(q.id)).map((q) => 'o:' + q.id);

/** Verteilt Zusatzfragen reihum auf die Lektionen. */
function spread(lessons: string[][], extra: string[]): string[][] {
  const out = lessons.map((l) => [...l]);
  extra.forEach((id, i) => out[i % out.length].push(id));
  return out;
}

function lessonsOf(unitId: string, groups: string[][], opts: Partial<Lesson> = {}): Lesson[] {
  return groups.map((pool, idx) => ({ id: `${unitId}-${idx + 1}`, unitId, idx, pool, ...opts }));
}

const TB_BESTAND =
  '<p>Bevor du über Soll und Haben nachdenkst, stell dir eine Frage: <b>Habe ich das am 31.12. noch?</b></p>' +
  '<p>Wenn ja, ist es ein <b>Bestandskonto</b> – gehört es uns, <b>aktiv</b>; schulden wir es, <b>passiv</b>. ' +
  'Wenn nein, ist es nur passiert: kostet es Geld, <b>Aufwand</b>; bringt es Geld, <b>Ertrag</b>.</p>';

function build(): Unit[] {
  const units: Unit[] = [];
  let no = 0;
  const add = (u: Omit<Unit, 'no'>) => units.push({ ...u, no: ++no });

  // 1 · Grundlagen des Rechnungswesens
  {
    const base = wq(['Rechnungswesen', 'Buchführung', 'Inventur', 'Inventar', 'Eigenkapitalvergleich']);
    const open = oq(['i1', 'i2', 'i3', 'i4', 'v1', 'v2', 'e1', 'j1']);
    add({
      id: 'grundlagen',
      title: 'Rechnungswesen & Inventur',
      sub: 'Buchführungspflicht, Inventur, Inventar, Eigenkapitalvergleich',
      tips: {
        rules: [
          'Das Rechnungswesen hat vier Aufgaben: <b>Dokumentation</b>, <b>Rechenschaftslegung und Information</b>, <b>Kontrolle</b>, <b>Disposition</b> (Folie 6).',
          '<b>Extern</b>: Finanzbuchhaltung mit Bilanz und GuV. <b>Intern</b>: KLR, Investitions- und Finanzrechnung.',
          '<b>Bilanz</b> = Bestände zu einem Zeitpunkt. <b>GuV</b> = Aufwendungen und Erträge eines Zeitraums.',
          '<b>§ 238 HGB</b>: Jeder Kaufmann muss Bücher führen. Ausnahme <b>§ 241a HGB</b>: Einzelkaufleute mit höchstens 800.000 € Umsatz und 80.000 € Jahresüberschuss an zwei Stichtagen.',
          '<b>Inventur</b> ist die Tätigkeit (Bestandsaufnahme), das <b>Inventar</b> das Ergebnis (Verzeichnis in Staffelform). Die <b>Bilanz</b> ist die Kurzfassung in Kontoform.',
          '<b>Eigenkapitalvergleich</b>: Gewinn = EK Ende − EK Anfang + Entnahmen − Einlagen.',
          'Aufbewahrung: Bücher, Inventare, Abschlüsse, Belege <b>10 Jahre</b>; Handelsbriefe <b>6 Jahre</b>.',
        ],
      },
      lessons: lessonsOf('grundlagen', spread(chunks(base, 4), open)),
    });
  }

  // 2 · Kontoarten
  add({
    id: 'kontoart',
    title: 'Kontoarten',
    sub: 'Aktiv, Passiv, Aufwand oder Ertrag?',
    tips: {
      intro: TB_BESTAND,
      rules: [
        '<b>Aktivkonten</b>: Vermögen – Maschinen, Rohstoffe, Forderungen, Bank, Kasse, Vorsteuer.',
        '<b>Passivkonten</b>: Kapital und Schulden – Eigenkapital, Darlehen, Verbindlichkeiten, Umsatzsteuer.',
        '<b>Aufwandskonten</b> (Klasse 6/7): Verbrauch und Kosten – Löhne, Miete, Abschreibung.',
        '<b>Ertragskonten</b> (Klasse 5): Umsatzerlöse, Zinserträge, Mieterträge.',
      ],
    },
    lessons: lessonsOf('kontoart', chunks(shuffle(CORE.map((k) => 'art:' + k), seeded('kontoart')), 6), { shuffle: true }),
  });

  // 3 · Soll und Haben
  {
    const ids = CORE.flatMap((k) => (['A', 'P'].includes(ACC[k].type) ? [`sh:${k}:true`, `sh:${k}:false`] : [`sh:${k}:true`]));
    add({
      id: 'sollhaben',
      title: 'Soll und Haben',
      sub: 'Auf welche Seite gehört die Buchung?',
      tips: {
        intro: '<p>Für jede Kontoart gilt immer dasselbe Schema – das solltest du im Schlaf können:</p>',
        table: 'sollhaben',
        rules: [
          'Aufwand verhält sich wie ein Aktivkonto: er entsteht im <b>Soll</b>.',
          'Ertrag verhält sich wie ein Passivkonto: er entsteht im <b>Haben</b>.',
        ],
      },
      lessons: lessonsOf('sollhaben', chunks(shuffle(ids, seeded('sollhaben')), Math.ceil(ids.length / 12)), { shuffle: true }),
    });
  }

  // 4 · Grundfaelle
  {
    const ids = GF_ITEMS.map((x) => 'gf:' + x.it.id);
    add({
      id: 'grundfaelle',
      title: 'Die vier Grundfälle',
      sub: 'Aktivtausch, Passivtausch, Mehrung, Minderung',
      tips: {
        intro: '<p>Jeder Geschäftsfall, der nur Bestandskonten betrifft, ist einer von vier Fällen. Frag dich: <b>Welche Bilanzseite</b> ist betroffen, und <b>ändert sich die Bilanzsumme</b>?</p>',
        table: 'grundfaelle',
        rules: [
          'Beide Konten aktiv: <b>Aktivtausch</b>. Beide passiv: <b>Passivtausch</b>.',
          'Ein Aktiv- und ein Passivkonto: Steht das Aktivkonto im Soll, ist es eine <b>Mehrung</b>, im Haben eine <b>Minderung</b>.',
          'Beim Tausch steckst du Geld nur von der linken in die rechte Hosentasche – die Bilanzsumme bleibt gleich.',
        ],
      },
      lessons: lessonsOf('grundfaelle', spread(chunks(ids, Math.ceil(ids.length / 8)), [...wq(['Bilanzveränderungen']), ...oq(['g1', 'g2', 'g3', 'g4'])]), { extra: 'gfb' }),
    });
  }

  // 5–14 · Buchungssaetze Level 1–10
  const extraQ: Record<number, string[]> = {
    3: wq(['Umsatzsteuer']),
    4: [...wq(['Beschaffung']), ...oq(['j3'])],
    6: wq(['Privat']),
    7: wq(['Abschreibung']),
    8: oq(['j2']),
    9: wq(['Bestandsveränderungen']),
    10: [...wq(['Abgrenzung', 'Rückstellungen']), ...oq(['a1', 'a2', 'a3', 'r1', 'r2'])],
  };
  LEVELS.forEach((L, i) => {
    const n = i + 1;
    const ids = ITEMS.filter((it) => it.lv === n).map((it) => it.id);
    const groups = spread(chunks(ids, Math.ceil(ids.length / 6)), extraQ[n] ?? []);
    add({
      id: `level${n}`,
      title: L.t,
      sub: `Buchungssätze · ${L.d}`,
      tips: {
        rules: L.rules,
        worked: L.worked,
        example: { text: L.ex[0], S: L.ex[1], H: L.ex[2] },
      },
      lessons: lessonsOf(`level${n}`, groups, n === 1 ? { extra: 'gen0' } : n === 3 ? { extra: 'gen1' } : {}),
    });
  });

  return units;
}

export const UNITS: Unit[] = build();
export const LESSONS: Lesson[] = UNITS.flatMap((u) => u.lessons);
export const LESSON_BY_ID: Record<string, Lesson> = Object.fromEntries(LESSONS.map((l) => [l.id, l]));
export const UNIT_BY_ID: Record<string, Unit> = Object.fromEntries(UNITS.map((u) => [u.id, u]));

/** Alle IDs, die irgendwo im Kurs vorkommen (fuer Tests und Statistik). */
export const ALL_IDS: string[] = [...new Set(LESSONS.flatMap((l) => l.pool))];
