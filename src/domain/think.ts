/**
 * "Zuschauen": Loesungsweg einer T-Konten-Aufgabe als Folge von Gedanken.
 * Jeder Gedanke ist ein kurzer Satz; Gedanken mit Konto (k) tragen beim Abspielen
 * genau diesen Eintrag in die Konten ein.
 */
import { humanNote } from '../data/wording';
import { KONTOWORT, SIDE, why } from './accounts';
import { ACC } from './content';
import { counterText } from './gegenkonto';
import { eur, near } from './format';
import { accName, accountsAt, sbSide, sum, type A4Task } from './tkonto';
import type { Row, Side } from './types';

export type ThoughtKind = 'read' | 'think' | 'post' | 'check' | 'tip';

export interface Thought {
  kind: ThoughtKind;
  t: string;
  /** Eintrag, der mit diesem Gedanken in die Konten kommt */
  k?: string;
  side?: Side;
  v?: number;
}

export const THOUGHT_LABEL: Record<ThoughtKind, string> = {
  read: 'Lesen',
  think: 'Überlegen',
  post: 'Eintragen',
  check: 'Kontrolle',
  tip: 'Merke',
};

const E = (v: number) => `${eur(v)} €`;
/** Konto mit vollem Namen (ohne Kuerzel wie "f." oder "aLL") */
const short = (k: string) => `${k} ${accName(k)}`;
const TAX = new Set(['2600', '4800']);
const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} und ${xs[xs.length - 1]}`);

/** Unterkonto und Hauptkonto in einer Abschlussbuchung (z. B. 6001 und 6000)? */
function subMain(S: Row[], H: Row[]): { sub: string; main: string } | null {
  if (S.length !== 1 || H.length !== 1) return null;
  const [a, b] = [S[0][0], H[0][0]];
  if (a === b || a.slice(0, 3) !== b.slice(0, 3)) return null;
  const sub = a.slice(-1) !== '0' && b.slice(-1) === '0' ? a : b;
  return { sub, main: sub === a ? b : a };
}

/** Warum diese Seite? Beim Abschluss geht es ums Ausgleichen, nicht um "mehr/weniger". */
function reason(k: string, side: Side, S: Row[], H: Row[], closing: boolean): string {
  const ks = [...S, ...H].map(([x]) => x);
  if (k === '8020') {
    if (ks.includes('3000')) return side === 'S' ? 'der Saldo der GuV (Gewinn) kommt zum Ausgleich ins Soll' : 'der Saldo der GuV (Verlust) kommt zum Ausgleich ins Haben';
    return side === 'S' ? 'die GuV sammelt alle Aufwendungen im Soll' : 'die GuV sammelt alle Erträge im Haben';
  }
  if (k === '3000') {
    if (ks.includes('8020')) return side === 'H' ? 'der Gewinn erhöht das Eigenkapital, deshalb Haben' : 'der Verlust mindert das Eigenkapital, deshalb Soll';
    return side === 'H' ? 'Eigenkapital wird mehr, deshalb Haben' : 'Eigenkapital wird weniger, deshalb Soll';
  }
  if (closing && ks.includes('8020')) {
    const t = ACC[k]?.type;
    if (t === 'W') return 'der Saldo steht im Soll, zum Abschließen kommt er ins Haben';
    if (t === 'E') return 'der Saldo steht im Haben, zum Abschließen kommt er ins Soll';
  }
  const sm = closing ? subMain(S, H) : null;
  if (sm) return k === sm.sub ? `das Unterkonto wird ausgeglichen, deshalb ${SIDE[side]}` : `das Hauptkonto übernimmt den Betrag, deshalb ${SIDE[side]}`;
  return why(k, side);
}

const NACHLASS = /Nachl|Erlösberichtigung|Skont/;

/** Zusatz zur Hoehe eines Betrags (Umsatzsteuer, Bruttobetrag, Skonto). */
function amountNote(k: string, v: number, own: Row[], other: Row[], skonto: number | null): string {
  const nl = own.find(([x]) => NACHLASS.test(accName(x)));
  if (skonto && nl) {
    if (k === nl[0]) return ` (${String(skonto).replace('.', ',')} % von ${E(Math.round((v / skonto) * 10000) / 100)} netto)`;
    if (TAX.has(k) && near(v, Math.round(nl[1] * 19) / 100)) return ` (die Steuer sinkt mit: 19 % von ${E(nl[1])})`;
    const minus = own.filter(([x]) => x !== k).reduce((s, [, x]) => s + x, 0);
    const total = other.reduce((s, [, x]) => s + x, 0);
    return ` (Rechnungsbetrag ${E(total)} minus Skonto samt Steuer ${E(minus)})`;
  }
  if (TAX.has(k)) {
    const base = own.filter(([x]) => !TAX.has(x)).reduce((s, [, x]) => s + x, 0);
    if (base > 0 && near(v, Math.round(base * 19) / 100)) return ` (19 % von ${E(base)})`;
  }
  if (own.length === 1 && other.length > 1) {
    if (skonto) return ' (der volle Rechnungsbetrag)';
    const tax = other.filter(([x]) => TAX.has(x)).reduce((s, [, x]) => s + x, 0);
    const rest = other.reduce((s, [, x]) => s + x, 0) - tax;
    if (tax > 0 && near(tax, Math.round(rest * 19) / 100)) return ` (${E(rest)} netto + ${E(tax)} Umsatzsteuer)`;
    return ' (die Summe der Gegenseite)';
  }
  return '';
}

/** Sonderfaelle beim Abschluss: kurzer Satz, was hier grundsaetzlich passiert. */
function closingIdea(S: Row[], H: Row[]): string | null {
  const ks = [...S, ...H].map(([k]) => k);
  const has = (k: string) => ks.includes(k);
  if (has('8020') && H.length > 1 && S.length === 1)
    return 'Jedes Aufwandskonto hat seinen Saldo im Soll. Zum Abschließen kommt der Saldo ins Haben des Aufwandskontos – die Gegenbuchung sammelt die GuV im Soll.';
  if (has('8020') && S.length > 1 && H.length === 1)
    return 'Jedes Ertragskonto hat seinen Saldo im Haben. Zum Abschließen kommt der Saldo ins Soll des Ertragskontos – die Gegenbuchung sammelt die GuV im Haben.';
  if (has('8020') && has('3000'))
    return 'Die GuV ist jetzt vollständig. Ist die Haben-Seite (Erträge) größer, gibt es Gewinn – er erhöht das Eigenkapital.';
  if (has('3000') && has('3001')) return 'Das Privatkonto ist ein Unterkonto des Eigenkapitals: Entnahmen mindern das Eigenkapital, Einlagen erhöhen es. Der Saldo geht aufs Eigenkapitalkonto.';
  if (has('2600') && has('4800'))
    return 'Vorsteuer (Forderung ans Finanzamt) und Umsatzsteuer (Schuld beim Finanzamt) werden verrechnet: Der kleinere Saldo wird auf das andere Konto umgebucht.';
  if (has('6520')) return 'Abschreibungen erfassen den Wertverlust der Anlagen: Aufwand im Soll, das Anlagekonto wird weniger.';
  if (has('5200')) return 'Bestandsveränderung: Mehr Erzeugnisse am Ende als am Anfang erhöhen den Erfolg (Haben bei 5200), weniger mindern ihn (Soll bei 5200).';
  // Unterkonto und Hauptkonto (z. B. 6001 und 6000, 2281 und 2280, 5001 und 5000)
  const sm = subMain(S, H);
  if (sm) {
    const nm = accName(sm.sub);
    const what = /Bezugskosten/.test(nm)
      ? 'Bezugskosten erhöhen die Anschaffungskosten – sie kommen zum Hauptkonto dazu.'
      : /Nachl/.test(nm)
        ? 'Nachlässe senken die Anschaffungskosten – sie werden vom Hauptkonto abgezogen.'
        : /Erlösberichtigung/.test(nm)
          ? 'Erlösberichtigungen (Skonti und Preisnachlässe an Kunden) mindern die Umsatzerlöse.'
          : '';
    return `${short(sm.sub)} ist ein Unterkonto von ${short(sm.main)}. Am Jahresende wird sein Saldo auf das Hauptkonto umgebucht. ${what}`.trim();
  }
  return null;
}

/** Eintraege in einer sinnvollen Reihenfolge: bei "viele an eins" zuerst die vielen, dann die Gegenbuchung. */
function postOrder(S: Row[], H: Row[]): [Side, Row][] {
  const s = S.map((r): [Side, Row] => ['S', r]);
  const h = H.map((r): [Side, Row] => ['H', r]);
  return S.length === 1 && H.length > 1 ? [...h, ...s] : [...s, ...h];
}

/** Anfangsbestaende eintragen. */
export function thinkOpening(t: A4Task): Thought[] {
  const out: Thought[] = [
    { kind: 'read', t: 'Zuerst die Anfangsbestände. Sie stehen in der Eröffnungsbilanz und kommen als erste Einträge (AB) in die Konten.' },
    { kind: 'think', t: 'Die Regel: Aktivkonten (Vermögen) beginnen im Soll, Passivkonten (Eigenkapital und Schulden) im Haben – spiegelverkehrt zur Bilanz.' },
  ];
  for (const a of t.acc) {
    if (!a.s || a.pre) continue;
    const typ = KONTOWORT[ACC[a.k]?.type ?? ''] ?? 'Konto';
    out.push({ kind: 'post', t: `${short(a.k)} ist ein ${typ} – Anfangsbestand ${E(a.v)} ins ${SIDE[a.s]}, Gegenkonto EBK.`, k: a.k, side: a.s, v: a.v });
  }
  const s = t.acc.filter((a) => a.s === 'S' && !a.pre).reduce((x, a) => x + a.v, 0);
  const h = t.acc.filter((a) => a.s === 'H' && !a.pre).reduce((x, a) => x + a.v, 0);
  out.push({ kind: 'check', t: `Soll ${E(s)} und Haben ${E(h)} – ${near(s, h) ? 'gleich groß, die Eröffnung stimmt.' : 'Achtung, das geht nicht auf.'}` });
  return out;
}

/** Einen Schritt (Geschaeftsfall oder Abschlussbuchung) buchen. */
export function thinkStep(t: A4Task, i: number, given: boolean, q: string): Thought[] {
  const st = t.steps[i];
  const { S, H } = st;
  const out: Thought[] = [];
  const text = q.replace(/^\(\d+[a-z]?\)\s*/, '');
  const skm = /(\d+(?:,\d+)?) % Skonto/.exec(q);
  const skonto = skm ? parseFloat(skm[1].replace(',', '.')) : null;

  if (given) {
    out.push({ kind: 'read', t: `Der Buchungssatz steht fest. Jetzt trage ich ihn Zeile für Zeile in die Konten ein: Soll-Zeilen auf die Soll-Seite, Haben-Zeilen auf die Haben-Seite.` });
  } else {
    out.push({ kind: 'read', t: text });
    if (st.ph === 'gf') {
      const names = [...S, ...H].map(([k]) => short(k));
      out.push({ kind: 'think', t: `Welche Konten sind betroffen? ${list(names)}.` });
    } else {
      const idea = closingIdea(S, H);
      if (idea) out.push({ kind: 'think', t: idea });
    }
    if (st.n && /\d\.\d{3}/.test(st.n)) out.push({ kind: 'think', t: `Die Zahlen dazu: ${humanNote(st.n)}.` });
    if (skonto) out.push({ kind: 'think', t: `Skonto ${String(skonto).replace('.', ',')} %: ${S.some(([x]) => x === '2800' || x === '2880') ? 'Der Kunde zahlt' : 'Wir zahlen'} weniger. Der Nachlass bezieht sich auf den Nettobetrag – die Steuer darauf sinkt anteilig mit.` });
  }

  const closing = st.ph !== 'gf';
  const order = given ? [...S.map((r): [Side, Row] => ['S', r]), ...H.map((r): [Side, Row] => ['H', r])] : postOrder(S, H);
  for (const [side, [k, v]] of order) {
    const own = side === 'S' ? S : H;
    const other = side === 'S' ? H : S;
    const extra = amountNote(k, v, own, other, skonto);
    const why2 = reason(k, side, S, H, closing);
    const ct = counterText([...new Set(other.map(([x]) => x).filter((x) => x !== k))]);
    const tx = given ? `${short(k)} steht im ${SIDE[side]}: ${E(v)} auf die ${SIDE[side]}-Seite (${why2}), Gegenkonto ${ct}.` : `${short(k)}: ${why2} – ${E(v)}${extra}.`;
    out.push({ kind: 'post', t: tx, k, side, v });
  }

  const s = S.reduce((x, [, v]) => x + v, 0);
  const h = H.reduce((x, [, v]) => x + v, 0);
  out.push({ kind: 'check', t: `Soll ${E(s)} = Haben ${E(h)} – die Buchung ist ausgeglichen.` });
  return out;
}

/** Schlussbestaende: Saldo jedes Bestandskontos ins SBK. */
export function thinkClosing(t: A4Task): Thought[] {
  const A = accountsAt(t, t.steps.length, true);
  const out: Thought[] = [
    { kind: 'read', t: 'Zum Schluss werden die Bestandskonten abgeschlossen.' },
    { kind: 'think', t: 'Für jedes Konto: beide Seiten addieren. Saldo = größere minus kleinere Seite. Er kommt auf die kleinere Seite und geht ins Schlussbilanzkonto (SBK). Bei Aktivkonten ist das das Haben, bei Passivkonten das Soll.' },
  ];
  for (const { k, v } of t.sb) {
    const a = A[k] ?? { k, S: [], H: [] };
    const s = sum(a.S);
    const h = sum(a.H);
    const side = sbSide(k);
    out.push({ kind: 'post', t: `${short(k)}: Soll ${E(s)}, Haben ${E(h)} – Saldo ${E(v)} ins ${SIDE[side]}, Gegenkonto SBK.`, k, side, v });
  }
  out.push({ kind: 'check', t: `Alle Bestandskonten sind ausgeglichen.${t.gew != null ? ` Gewinn laut GuV: ${E(t.gew)}.` : ''}` });
  return out;
}
