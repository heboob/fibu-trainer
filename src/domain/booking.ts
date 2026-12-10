import { KONTOWORT, SIDE, why } from './accounts';
import { ACC, CONF, PAIR, nm } from './content';
import { eur, near } from './format';
import type { Item, Row, Side } from './types';

/**
 * Ein Buchungssatz: Soll-Zeilen "an" Haben-Zeilen.
 * Kennt seine eigene Pruefung gegen eine Eingabe.
 */
export class Buchungssatz {
  constructor(
    readonly soll: Row[],
    readonly haben: Row[],
  ) {}

  static aus(item: Pick<Item, 'S' | 'H'>): Buchungssatz {
    return new Buchungssatz(item.S, item.H);
  }

  get summeSoll(): number {
    return this.soll.reduce((s, [, a]) => s + a, 0);
  }

  get summeHaben(): number {
    return this.haben.reduce((s, [, a]) => s + a, 0);
  }

  /** Soll und Haben gleich gross? */
  istAusgeglichen(): boolean {
    return Math.abs(this.summeSoll - this.summeHaben) < 0.011;
  }

  konten(): string[] {
    return [...this.soll, ...this.haben].map(([k]) => k);
  }

  /** Gleiche Konten mit gleichen Betraegen auf beiden Seiten (Reihenfolge egal)? */
  gleich(other: Buchungssatz): boolean {
    return sameRows(this.soll, other.soll) && sameRows(this.haben, other.haben);
  }
}

const sortRows = (a: Row[]) => [...a].sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : x[1] - y[1]));

function sameRows(a: Row[], b: Row[]): boolean {
  if (a.length !== b.length) return false;
  const A = sortRows(a);
  const B = sortRows(b);
  return A.every((r, i) => r[0] === B[i][0] && near(r[1], B[i][1]));
}

const keyOf = (a: Row[]) => a.map((r) => r[0]).sort().join(',');

/** Erlaubte Alternativkonten auf das gewollte Konto abbilden. */
function aliasMatch(item: Item, k: string): string {
  if (!item.alt) return k;
  for (const [want, alts] of Object.entries(item.alt)) if (alts.includes(k)) return want;
  return k;
}

export type RowState = 'ok' | 'warn' | 'bad';

export interface CheckedRow {
  st: RowState;
  k: string;
  side: Side;
  a: number;
  /** Betrag des Nutzers, falls abweichend */
  u?: number;
  /** Steht beim Nutzer auf dieser (falschen) Seite */
  ws?: Side;
  /** Zeile des Nutzers, die nicht in die Loesung gehoert */
  extra?: boolean;
  paired?: boolean;
  pair?: CheckedRow;
  /** Kommentar fuer die Erklaerung */
  c: string;
  /** Welche Eingabezeile gemeint ist (zum Einfaerben) */
  ui?: { side: Side; i: number };
}

/** Kurzer Hinweis, warum ein Betrag falsch sein koennte. */
export function amtHint(u: number, r: number): string {
  if (near(u, r * 1.19)) return 'Das ist der Bruttobetrag – hier gehört der Nettobetrag hin.';
  if (near(u * 1.19, r)) return 'Das ist der Nettobetrag – hier gehört der Bruttobetrag hin (netto × 1,19).';
  if (near(u, (r / 0.19) * 1.19) || near(u, r / 0.19)) return 'Das ist ein Grundbetrag – hier gehört nur die Steuer hin (19 %).';
  if (near(u * 0.19, r) || near((u * 0.19) / 1.19, r)) return 'Hier gehört nur die Steuer hin: 19 % vom Nettobetrag.';
  if (near(u * 100, r) || near(u / 100, r) || near(u * 10, r) || near(u / 10, r)) return 'Kommastelle bzw. Nullen prüfen.';
  return '';
}

function extraHint(k: string, item: Item): string {
  const sol = [...item.S, ...item.H].map((r) => r[0]);
  if (CONF[k] && sol.includes(CONF[k][0])) return `Verwechslung mit ${nm(CONF[k][0])}. ${CONF[k][1]}`;
  for (const [a, b] of Object.entries(PAIR)) {
    if (k === a && sol.includes(b)) return `Hier wird aufwandsorientiert gebucht: ${nm(b)} statt Lagerkonto.`;
    if (k === b && sol.includes(a)) return `Hier wird bestandsorientiert gebucht: ${nm(a)} statt Aufwandskonto.`;
  }
  if (['2800', '2880'].includes(k) && (sol.includes('2400') || sol.includes('4400')))
    return 'Auf Ziel fließt kein Geld – keine Bank oder Kasse.';
  return 'Dieses Konto kommt in der Lösung nicht vor.';
}

function softHint(k: string, item: Item): string {
  const sol = [...item.S, ...item.H].map((r) => r[0]);
  if (CONF[k] && sol.includes(CONF[k][0])) return CONF[k][1].split('.')[0] + '.';
  for (const [a, b] of Object.entries(PAIR))
    if ((k === a && sol.includes(b)) || (k === b && sol.includes(a)))
      return 'Lies nochmal im Aufgabentext: bestands- oder aufwandsorientiert?';
  if (['2800', '2880'].includes(k) && (sol.includes('2400') || sol.includes('4400'))) return 'Auf Ziel fließt kein Geld.';
  return '';
}

/** Vergleicht die Eingabe Zeile fuer Zeile mit der Loesung. */
export function analyze(item: Item, uS: Row[], uH: Row[]): CheckedRow[] {
  const rows: CheckedRow[] = [];
  const U: Record<Side, Row[]> = { S: uS, H: uH };
  const used: Record<Side, boolean[]> = { S: uS.map(() => false), H: uH.map(() => false) };

  for (const side of ['S', 'H'] as Side[]) {
    for (const [k, a] of item[side]) {
      let i = U[side].findIndex((r, j) => !used[side][j] && r[0] === k && near(r[1], a));
      if (i >= 0) {
        used[side][i] = true;
        rows.push({ st: 'ok', k, side, a, c: why(k, side), ui: { side, i } });
        continue;
      }
      i = U[side].findIndex((r, j) => !used[side][j] && r[0] === k);
      if (i >= 0) {
        used[side][i] = true;
        const u = U[side][i][1];
        rows.push({
          st: 'warn', k, side, a, u, ui: { side, i },
          c: `Konto und Seite stimmen, Betrag nicht: du hast ${eur(u)} €. ${amtHint(u, a)}`.trim(),
        });
        continue;
      }
      const o: Side = side === 'S' ? 'H' : 'S';
      i = U[o].findIndex((r, j) => !used[o][j] && r[0] === k);
      if (i >= 0) {
        used[o][i] = true;
        rows.push({
          st: 'bad', k, side, a, ws: o, ui: { side: o, i },
          c: `Steht bei dir im ${SIDE[o]} – gehört ins ${SIDE[side]}: ${why(k, side)}.`,
        });
        continue;
      }
      rows.push({ st: 'bad', k, side, a, c: `Fehlt. ${why(k, side)}.` });
    }
  }

  for (const side of ['S', 'H'] as Side[]) {
    U[side].forEach((r, j) => {
      if (used[side][j]) return;
      let c = extraHint(r[0], item);
      const m = rows.find((x) => x.side === side && !x.extra && !x.paired && x.c.startsWith('Fehlt.'));
      let pair: CheckedRow | undefined;
      if (m) {
        m.paired = true;
        pair = m;
        if (c === 'Dieses Konto kommt in der Lösung nicht vor.')
          c = `Falsches Konto – statt ${nm(r[0])} gehört hier ${nm(m.k)} hin.`;
        m.c = `Fehlt – du hast stattdessen ${nm(r[0])} gebucht. ${why(m.k, side)}.`;
      }
      rows.push({ st: 'bad', k: r[0], side, a: r[1], extra: true, c, pair, ui: { side, i: j } });
    });
  }
  return rows;
}

export interface BookingResult {
  ok: boolean;
  /** Kurze Ueberschrift, was falsch ist */
  msg: string;
  /** Fehlerkategorie fuer die Statistik */
  cat: string;
  rows: CheckedRow[];
}

/** Prueft einen Buchungssatz. `none` = Nutzer hat "Keine Buchung" gewaehlt. */
export function checkBooking(item: Item, uS: Row[], uH: Row[], none = false): BookingResult {
  if (none) {
    const ok = !!item.none;
    return { ok, msg: ok ? '' : 'Hier ist eine Buchung nötig.', cat: ok ? '' : 'Buchung nötig, aber „Keine Buchung“ gewählt', rows: [] };
  }
  const mS: Row[] = uS.map((r) => [aliasMatch(item, r[0]), r[1]]);
  const mH: Row[] = uH.map((r) => [aliasMatch(item, r[0]), r[1]]);
  const ok = !item.none && sameRows(mS, item.S) && sameRows(mH, item.H);
  let msg = '';
  let cat = '';
  if (!ok) {
    const ks = keyOf(mS), kh = keyOf(mH), cs = keyOf(item.S), ch = keyOf(item.H);
    const all = [...mS, ...mH].map((r) => r[0]);
    const sol = [...item.S, ...item.H].map((r) => r[0]);
    const has = (k: string) => all.includes(k);
    const inSol = (k: string) => sol.includes(k);
    if (item.none) { msg = 'Hier wird noch nichts gebucht.'; cat = 'Gebucht, obwohl keine Buchung nötig'; }
    else if (ks === ch && kh === cs) { msg = 'Konten richtig, aber Soll und Haben vertauscht.'; cat = 'Soll und Haben vertauscht'; }
    else if (ks === cs && kh === ch) {
      msg = 'Konten richtig, aber die Beträge stimmen nicht.';
      cat = sol.some((k) => ['2600', '4800'].includes(k)) ? 'Beträge falsch (netto/brutto/Steuer)' : 'Beträge falsch';
    } else if ((has('2400') && !inSol('2400') && inSol('4400') && !has('4400')) || (has('4400') && !inSol('4400') && inSol('2400') && !has('2400'))) {
      msg = 'Forderung und Verbindlichkeit verwechselt. Wenn wir kaufen, entsteht eine Verbindlichkeit – wenn wir verkaufen, eine Forderung.';
      cat = 'Forderung/Verbindlichkeit verwechselt';
    } else if ((has('2600') && inSol('4800') && !has('4800')) || (has('4800') && inSol('2600') && !has('2600'))) {
      msg = 'Vorsteuer und Umsatzsteuer verwechselt. Beim Einkauf zahlst du Vorsteuer, beim Verkauf berechnest du Umsatzsteuer.';
      cat = 'Vorsteuer/Umsatzsteuer verwechselt';
    } else if (sol.some((k) => ['2600', '4800'].includes(k)) && !all.some((k) => ['2600', '4800'].includes(k))) {
      msg = 'Die Umsatzsteuer bzw. Vorsteuer fehlt.';
      cat = 'Steuer vergessen';
    } else if ((inSol('2400') || inSol('4400')) && !sol.some((k) => ['2800', '2880'].includes(k)) && all.some((k) => ['2800', '2880'].includes(k))) {
      msg = 'Hier fließt kein Geld – keine Bank oder Kasse.';
      cat = 'Bank/Kasse bei Zielgeschäft';
    } else if (Object.entries(PAIR).some(([a, b]) => (inSol(a) && has(b) && !has(a)) || (inSol(b) && has(a) && !has(b)))) {
      msg = 'Bestands- und aufwandsorientierte Buchung verwechselt (Klasse 2 vs. Klasse 6).';
      cat = 'Bestands-/aufwandsorientiert verwechselt';
    } else if (['2001', '2002', '2011', '2012', '2281', '6001', '6002', '6011', '6012', '6021', '6022', '5001', '5101'].some((k) => inSol(k) !== has(k))) {
      msg = 'Unterkonto falsch oder nicht genutzt.';
      cat = 'Unterkonten (Bezugskosten/Nachlässe)';
    } else {
      msg = 'Mindestens ein Konto passt nicht.';
      cat = 'Falsches Konto';
    }
  }
  return { ok, msg, cat, rows: item.none ? [] : analyze(item, mS, mH) };
}

export interface HintLine {
  st: RowState | 'miss';
  k?: string;
  side: Side;
  t: string;
  ui?: { side: Side; i: number };
}

/** Tipps nach dem ersten Fehlversuch – verraten nicht die Loesung. */
export function hintLines(item: Item, rows: CheckedRow[]): HintLine[] {
  const L: HintLine[] = [];
  for (const r of rows) {
    if (r.st === 'ok') L.push({ st: 'ok', k: r.k, side: r.side, t: 'Stimmt.', ui: r.ui });
    else if (r.st === 'warn')
      L.push({ st: 'warn', k: r.k, side: r.side, ui: r.ui, t: `Konto und Seite passen, der Betrag nicht. ${amtHint(r.u!, r.a)}`.trim() });
    else if (r.ws)
      L.push({
        st: 'bad', k: r.k, side: r.ws, ui: r.ui,
        t: 'Richtiges Konto, aber falsche Seite.' + (ACC[r.k]?.type !== 'X' ? ` Überleg: ${KONTOWORT[ACC[r.k].type]} – wird es hier mehr oder weniger?` : ''),
      });
    else if (r.extra)
      L.push({
        st: 'bad', k: r.k, side: r.side, ui: r.ui,
        t: `Dieses Konto passt hier nicht. ${softHint(r.k, item)}${r.pair ? ` Gesucht ist ein ${KONTOWORT[ACC[r.pair.k].type]}.` : ''}`.trim(),
      });
  }
  const miss = rows.filter((r) => r.st === 'bad' && !r.extra && !r.ws && !r.paired);
  for (const side of ['S', 'H'] as Side[]) {
    const m = miss.filter((r) => r.side === side);
    if (m.length)
      L.push({
        st: 'miss', side,
        t: m.length === 1
          ? `Im ${SIDE[side]} fehlt noch ein Konto: ein ${KONTOWORT[ACC[m[0].k].type]}.`
          : `Im ${SIDE[side]} fehlen noch ${m.length} Konten: ${m.map((r) => KONTOWORT[ACC[r.k].type]).join(', ')}.`,
      });
  }
  return L;
}
