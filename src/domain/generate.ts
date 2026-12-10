import { ACC } from './content';
import { eur } from './format';
import type { Item, Row } from './types';

/** Erzeugte Buchungssatz-Aufgabe (zufaellige Betraege), wird nicht in der Wiederholung gespeichert. */
export interface GenItem extends Item {
  gen: true;
  ust: boolean;
  hint: string;
}

type Rand = () => number;

const pick = <T,>(a: T[], r: Rand) => a[Math.floor(r() * a.length)];
const between = (a: number, b: number, step: number, r: Rand) => Math.round((a + r() * (b - a)) / step) * step;
const PAY: Record<string, string> = { bar: '2880', bank: '2800' };
const r2 = (x: number) => Math.round(x * 100) / 100;

type Tpl = (r: Rand) => { t: string; S: Row[]; H: Row[]; hint: string };

function templates(ust: boolean): Tpl[] {
  const T: Tpl[] = [];
  T.push((r) => {
    const it = pick<[string, string]>([['2000', 'Rohstoffe'], ['2020', 'Hilfsstoffe'], ['0700', 'eine Maschine'], ['0840', 'einen Lieferwagen'], ['0800', 'einen Büroschrank']], r);
    const big = ['0700', '0840'].includes(it[0]);
    const n = big ? between(5000, 40000, 500, r) : between(300, 6000, 100, r);
    const w = pick(['ziel', 'bank', 'bar'], r);
    const gk = w === 'ziel' ? '4400' : PAY[w];
    const g = r2(n * 1.19);
    let t = `Wir kaufen ${it[1]} für ${eur(n)} €${ust ? ' netto' : ''} ${w === 'ziel' ? 'auf Ziel' : w === 'bank' ? 'und bezahlen per Bank' : 'und zahlen bar'}.`;
    if (ust && r() < 0.3) t = `Wir kaufen ${it[1]} ${w === 'ziel' ? 'auf Ziel' : w === 'bank' ? 'per Banküberweisung' : 'gegen Barzahlung'}. Rechnungsbetrag (brutto): ${eur(g)} €.`;
    return {
      t,
      S: ust ? [[it[0], n], ['2600', r2(n * 0.19)]] : [[it[0], n]],
      H: [[gk, ust ? g : n]],
      hint: w === 'ziel'
        ? 'Auf Ziel fließt kein Geld. Wir kaufen, also schulden wir dem Lieferanten: Verbindlichkeiten statt Bank.'
        : `Geld geht raus, also steht ${ACC[gk].name} im Haben. Das Gekaufte steht im Soll.`,
    };
  });
  T.push((r) => {
    const n = between(500, 15000, 100, r);
    const w = pick(['ziel', 'ziel', 'bank', 'bar'], r);
    const gk = w === 'ziel' ? '2400' : PAY[w];
    const g = r2(n * 1.19);
    let t = `Wir verkaufen eigene Erzeugnisse für ${eur(n)} €${ust ? ' netto' : ''} ${w === 'ziel' ? 'auf Ziel' : w === 'bank' ? '– der Kunde zahlt sofort per Bank' : '– der Kunde zahlt bar'}.`;
    if (ust && r() < 0.3) t = `Wir verkaufen eigene Erzeugnisse ${w === 'ziel' ? 'auf Ziel' : w === 'bank' ? '– Zahlung sofort per Bank' : 'gegen Barzahlung'}. Rechnungsbetrag (brutto): ${eur(g)} €.`;
    return {
      t,
      S: [[gk, ust ? g : n]],
      H: ust ? [['5000', n], ['4800', r2(n * 0.19)]] : [['5000', n]],
      hint: (w === 'ziel' ? 'Verkauf auf Ziel: Der Kunde schuldet uns, also Forderungen statt Bank. ' : 'Geld kommt rein, also Bank/Kasse im Soll. ')
        + 'Umsatzerlöse sind Ertrag und stehen im Haben.' + (ust ? ' Beim Verkauf Umsatzsteuer, nicht Vorsteuer.' : ''),
    };
  });
  if (!ust) {
    T.push((r) => {
      const n = between(500, 12000, 100, r), w = pick(['bank', 'bar', 'bank'], r);
      return { t: `Ein Kunde bezahlt seine offene Rechnung über ${eur(n)} € ${w === 'bank' ? 'per Banküberweisung' : 'bar'}.`, S: [[PAY[w], n]], H: [['2400', n]], hint: 'Geld kommt rein (Soll). Die Forderung ist erledigt und wird weniger (Haben).' };
    });
    T.push((r) => {
      const n = between(500, 12000, 100, r), w = pick(['bank', 'bar', 'bank'], r);
      return { t: `Wir bezahlen eine offene Lieferantenrechnung über ${eur(n)} € ${w === 'bank' ? 'per Banküberweisung' : 'bar'}.`, S: [['4400', n]], H: [[PAY[w], n]], hint: 'Geld geht raus (Haben). Unsere Verbindlichkeit ist erledigt und wird weniger (Soll).' };
    });
    T.push((r) => {
      const a = pick<[string, string, number, number]>([['6200', 'Löhne', 2000, 15000], ['6300', 'Gehälter', 2000, 15000], ['6700', 'die Miete für die Lagerhalle', 400, 3000], ['6050', 'die Stromrechnung', 100, 1500], ['6870', 'eine Werbeanzeige', 200, 2000], ['7510', 'Zinsen für unser Darlehen', 100, 1500], ['6800', 'Büromaterial', 50, 600]], r);
      const n = between(a[2], a[3], a[3] > 3000 ? 100 : 10, r), w = pick(['bank', 'bank', 'bar'], r);
      return { t: `Wir zahlen ${a[1]} über ${eur(n)} € ${w === 'bank' ? 'per Bank' : 'bar'}.`, S: [[a[0], n]], H: [[PAY[w], n]], hint: `Wir zahlen, also steht ${ACC[PAY[w]].name} im Haben. ${ACC[a[0]].name} ist Aufwand und steht im Soll.` };
    });
    T.push((r) => {
      const a = pick<[string, string, number, number]>([['5401', 'Miete für eine von uns vermietete Halle', 500, 3000], ['5710', 'Zinsen für unser Guthaben', 20, 800]], r);
      const n = between(a[2], a[3], 10, r), w = pick(['bank', 'bank', 'bar'], r);
      return { t: `Wir erhalten ${a[1]}: ${eur(n)} € ${w === 'bank' ? 'aufs Bankkonto' : 'bar'}.`, S: [[PAY[w], n]], H: [[a[0], n]], hint: `Wir bekommen Geld, also steht ${ACC[PAY[w]].name} im Soll. ${ACC[a[0]].name} ist Ertrag und steht im Haben.` };
    });
    T.push((r) => {
      const n = between(5000, 50000, 1000, r);
      return { t: `Wir nehmen ein Darlehen über ${eur(n)} € auf. Das Geld wird unserem Bankkonto gutgeschrieben.`, S: [['2800', n]], H: [['4250', n]], hint: 'Geld kommt rein (Bank im Soll). Wir schulden mehr: Darlehen ist passiv und wird mehr (Haben).' };
    });
    T.push((r) => {
      const n = between(1000, 10000, 500, r);
      return { t: `Wir tilgen (zahlen zurück) ${eur(n)} € unseres Darlehens per Banküberweisung.`, S: [['4250', n]], H: [['2800', n]], hint: 'Geld geht raus (Bank im Haben). Darlehen ist passiv und wird weniger (Soll).' };
    });
    T.push((r) => {
      const n = between(100, 3000, 50, r);
      return r() < 0.5
        ? { t: `Wir zahlen ${eur(n)} € Bargeld aus der Kasse auf unser Bankkonto ein.`, S: [['2800', n]], H: [['2880', n]], hint: 'Bank wird mehr (Soll), Kasse wird weniger (Haben). Aktivtausch.' }
        : { t: `Wir heben ${eur(n)} € vom Bankkonto ab und legen das Geld in die Kasse.`, S: [['2880', n]], H: [['2800', n]], hint: 'Kasse wird mehr (Soll), Bank wird weniger (Haben).' };
    });
  }
  return T;
}

/** Zufaelliger Buchungssatz. ust = mit Umsatzsteuer (Level 3), sonst ohne (Level 1). */
export function genBooking(ust: boolean, r: Rand = Math.random): GenItem {
  const x = pick(templates(ust), r)(r);
  return {
    id: 'g:' + x.t,
    ch: ust ? 'K6' : 'K4',
    src: 'Zufallsaufgabe',
    q: x.t,
    ctx: ust ? 'Umsatzsteuersatz 19 %.' : undefined,
    S: x.S,
    H: x.H,
    lv: ust ? 3 : 1,
    rows: ust ? 2 : 1,
    gen: true,
    ust,
    hint: x.hint,
  };
}
