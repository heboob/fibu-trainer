/**
 * Gegenkonto eines T-Konto-Eintrags: was man in der Klausur neben den Betrag schreibt
 * ("EBK", "1) Bank", "SBK", "GuV"). Die Pruefung ist bewusst grosszuegig: Nummer, Name
 * oder eine uebliche Abkuerzung reichen, die laufende Nummer des Geschaeftsfalls ist egal.
 */
import { searchAccounts } from './accounts';
import { ACC, FULL } from './content';
import type { A4Task } from './tkonto';
import type { Side } from './types';

/**
 * Uebliche Kuerzel je Konto. Das erste ist die Kurzform, die die App selbst hinschreibt
 * (Loesung, Zuschauen).
 */
const ALIAS: Record<string, string[]> = {
  '8000': ['EBK', 'EB', 'AB', 'Eröffnungsbilanzkonto', 'Eröffnungsbilanz', 'Anfangsbestand', 'Eröffnung'],
  '8010': ['SBK', 'SB', 'Schlussbilanzkonto', 'Schlussbilanz', 'Schlussbestand'],
  '8020': ['GuV', 'G+V', 'GuV-Konto', 'Gewinn- und Verlustkonto', 'Gewinn', 'Verlust', 'Erfolg'],
  '0500': ['Grundstücke', 'Grundst', 'Grund und Boden', 'GuB'],
  '0700': ['TA u. M.', 'TA', 'TAM', 'Maschinen', 'Masch', 'Technische Anlagen'],
  '0800': ['BGA', 'BuGA', 'Betriebs- und Geschäftsausstattung', 'Geschäftsausstattung', 'Andere Anlagen'],
  '0840': ['Fuhrpark', 'Fahrzeuge', 'Kfz', 'Pkw', 'Lkw'],
  '2000': ['Rohstoffe', 'RS', 'Rohst', 'RHB'],
  '2001': ['BZK Rohstoffe', 'BZK', 'Bezugskosten'],
  '2002': ['NL Rohstoffe', 'NL', 'Nachlässe'],
  '2020': ['Hilfsstoffe', 'HS', 'Hilfsst'],
  '2100': ['Unf. Erz.', 'UE', 'UFE', 'Unfertige', 'Unfertige Erzeugnisse'],
  '2200': ['Fert. Erz.', 'FE', 'Fertige', 'Fertige Erzeugnisse'],
  '2280': ['Handelswaren', 'Waren', 'HW'],
  '2281': ['BZK Waren', 'BZK', 'Bezugskosten'],
  '2400': ['Ford. LL', 'Ford', 'Forderungen', 'FLL', 'FaLL', 'Ford aLL', 'Ford LuL', 'Kunde', 'Kunden', 'Debitoren'],
  '2600': ['Vorsteuer', 'VSt', 'VoSt', 'Vorst', 'VS'],
  '2640': ['SV-Vorausz.', 'SV', 'SV-VZ', 'SV-Vorauszahlung'],
  '2650': ['Ford. MA', 'Ford Mitarbeiter', 'Vorschuss', 'Mitarbeiter'],
  '2800': ['Bank', 'BK', 'Bankguthaben', 'Kreditinstitute', 'Kreditinstitut', 'KI', 'Guthaben'],
  '2880': ['Kasse', 'KA'],
  '2900': ['ARA', 'aktive RAP', 'aRAP', 'Aktive Rechnungsabgrenzung'],
  '3000': ['EK', 'Eigenkapital', 'Kapital'],
  '3001': ['Privat', 'P', 'PE', 'Privatentnahme', 'Privatkonto'],
  '3800': ['Steuerrückst.', 'StRück', 'Steuerrückstellungen', 'Rückstellungen', 'Rückst', 'Rst'],
  '3900': ['Sonst. Rückst.', 'Rückstellungen', 'Rückst', 'Rst'],
  '4250': ['Darlehen', 'Darl', 'LBV', 'Bankverb', 'langfr Bankverb', 'Hypothek', 'Kredit'],
  '4400': ['Verb. LL', 'Verb', 'VLL', 'VaLL', 'Verb aLL', 'Verb LuL', 'Verbindlichkeiten', 'Lieferant', 'Lieferanten', 'Kreditoren'],
  '4800': ['USt', 'UmSt', 'Umsatzsteuer', 'MwSt', 'Mehrwertsteuer'],
  '4830': ['Verb. FB', 'FB', 'Finanzamt', 'FA', 'Verb FA', 'FB-Verb', 'Finanzbehörden'],
  '4890': ['Sonst. Verb.', 'sonst Verb', 'SV', 'Sozialversicherung', 'sonstige Verbindlichkeiten'],
  '4900': ['PRA', 'passive RAP', 'pRAP', 'Passive Rechnungsabgrenzung'],
  '5000': ['Umsatzerlöse', 'UE', 'UEr', 'UErl', 'Erlöse', 'Umsatz', 'UfE'],
  '5001': ['Erlösber.', 'Erlösberichtigungen', 'ErlB', 'Erlösschmälerungen'],
  '5100': ['UE Waren', 'UEW', 'Umsatzerlöse', 'Erlöse', 'Umsatz', 'Warenverkauf'],
  '5200': ['BV', 'BestV', 'Bestandsveränderungen', 'BVÄ'],
  '5401': ['Mieterträge', 'Miete', 'Mietertrag'],
  '5410': ['Prov.-Ertr.', 'Provisionserträge', 'Prov', 'Provision', 'Provisionsertrag'],
  '5420': ['Entnahme G.', 'Entnahme', 'EvG', 'UWA', 'unentgeltliche Wertabgabe', 'Eigenverbrauch'],
  '5480': ['Ertr. Aufl. Rückst.', 'Auflösung', 'Erträge Auflösung', 'Ertr Rückst'],
  '5710': ['Zinserträge', 'Zinsen', 'ZE', 'Zinsertrag'],
  '6000': ['AfR', 'AfRS', 'Aufw Rohstoffe', 'Rohstoffaufwand', 'Rohstoffaufwendungen', 'Rohstoffverbrauch', 'RS-Aufwand', 'Materialaufwand'],
  '6001': ['BZK (Aufw.)', 'BZK', 'Bezugskosten'],
  '6002': ['NL (Aufw.)', 'NL', 'Nachlässe'],
  '6020': ['AfH', 'AfHS', 'Aufw Hilfsstoffe', 'Hilfsstoffaufwand', 'Hilfsstoffverbrauch'],
  '6022': ['NL Hilfsst.', 'NL', 'Nachlässe'],
  '6080': ['AfW', 'Aufw Waren', 'Warenaufwand', 'Wareneinsatz', 'Wareneinkauf', 'WE'],
  '6140': ['Frachten', 'Fracht', 'Ausgangsfrachten', 'AF'],
  '6150': ['Vertriebsprov.', 'Vertriebsprovisionen', 'Provision', 'Prov'],
  '6200': ['Löhne', 'Lohn'],
  '6300': ['Gehälter', 'Gehalt', 'Geh'],
  '6400': ['AG-Anteil SV', 'AG-Anteil', 'AGA', 'AG-SV', 'SV-AG', 'Arbeitgeberanteil', 'soziale Abgaben'],
  '6520': ['AfA', 'Abschreibungen', 'Abschreibung', 'Abschr'],
  '6700': ['Miete', 'Mietaufwand', 'Mietaufwendungen'],
  '6990': ['Periodenfr. Aufw.', 'periodenfremd', 'PfA'],
  '7030': ['Kfz-Steuer', 'KfzSt', 'Kfz'],
  '7700': ['GewSt', 'Gewerbesteuer'],
};

/** Name fuer Konten, die nicht im Kontenrahmen der App stehen. */
const EXTRA_NAME: Record<string, string> = { '8000': 'Eröffnungsbilanzkonto' };

const norm = (s: string) => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
const compact = (s: string) => norm(s).replace(/[^a-z0-9+]/g, '');

/** Laufende Nummer und Fuellwoerter weg: "(1) an Bank" -> "bank". */
function strip(input: string): string {
  let s = norm(input).trim();
  s = s.replace(/^\(?\s*\d{1,2}\s*[).:]\s*/, '');
  s = s.replace(/^\d{1,2}\s+(?=\D)/, '');
  s = s.replace(/\s*\(\d{1,2}\)\s*$/, '');
  s = s.replace(/^(an|per)\s+/, '');
  return s;
}
const core = (input: string) => compact(strip(input));

/** Buchstaben von a in derselben Reihenfolge in b, gleicher Anfang ("verbll" in "verbindlichkeiten…"). */
function abbrevOf(a: string, b: string): boolean {
  if (a.length < 2 || a[0] !== b[0]) return false;
  let j = 0;
  for (const ch of b) if (ch === a[j] && ++j === a.length) return true;
  return false;
}

const namesOf = (k: string): string[] => [FULL[k], ACC[k]?.name, EXTRA_NAME[k], ...(ALIAS[k] ?? [])].filter((x): x is string => !!x).map(compact);

/** Alle Konten, deren Namen oder Kuerzel die App kennt (fuer "das ist ein anderes Konto"). */
const KNOWN = [...new Set([...Object.keys(ALIAS), ...Object.keys(ACC)])];

/** Kurzform, die die App fuer ein Gegenkonto hinschreibt ("Bank", "Verb. LL", "EBK"). */
export function counterShort(k: string): string {
  return ALIAS[k]?.[0] ?? ACC[k]?.name ?? k;
}

/** Gegenkonto(en) als Text: ein Konto als Kurzform, mehrere als "div.". */
export function counterText(ks: string[]): string {
  return ks.length === 1 ? counterShort(ks[0]) : ks.length > 1 ? 'div.' : '';
}

/**
 * Gegenkonten eines Eintrags: bei den Anfangsbestaenden das EBK, beim Abschluss das SBK,
 * sonst die Konten auf der anderen Seite des Buchungssatzes.
 */
export function countersOf(t: A4Task, step: number | 'eb' | 'sb', k: string, side: Side): string[] {
  if (step === 'eb') return ['8000'];
  if (step === 'sb') return ['8010'];
  const st = t.steps[step];
  return [...new Set((side === 'S' ? st.H : st.S).map((r) => r[0]).filter((x) => x !== k))];
}

/** Passt die Beschriftung zu einem der erwarteten Gegenkonten? */
export function labelOk(input: string, expected: string[]): boolean {
  const c = core(input);
  if (!c || !expected.length) return false;
  if (expected.length > 1 && /^(div|diverse|versch|verschiedene|mehrere)/.test(c)) return true;
  // Kontonummer entscheidet, wenn eine dasteht
  const nums = c.match(/\d{4}/g);
  if (nums) return nums.some((n) => expected.includes(n));
  // genau der Name oder ein Kuerzel eines erwarteten Kontos
  if (expected.some((k) => namesOf(k).includes(c))) return true;
  // genau der Name eines anderen Kontos ("SBK" statt "EBK", "Kasse" statt "Bank")
  if (KNOWN.some((k) => !expected.includes(k) && namesOf(k).includes(c))) return false;
  // sonst eine Abkuerzung des Namens ("Verb. LL", "Prov.ertr.")
  return expected.some((k) => namesOf(k).some((n) => abbrevOf(c, n)));
}

/** Eroeffnungs- und Abschlusskonten: Kuerzel, Name, Suchbegriffe (ohne zu kurze wie "AB"). */
const SPECIAL: Record<string, { tag: string; name: string; keys: string[] }> = {
  '8000': { tag: 'EBK', name: 'Eröffnungsbilanzkonto', keys: ['ebk', 'eroeffnungsbilanzkonto', 'anfangsbestand', '8000'] },
  '8010': { tag: 'SBK', name: 'Schlussbilanzkonto', keys: ['sbk', 'schlussbilanzkonto', 'schlussbestand', '8010'] },
  '8020': { tag: 'GuV', name: 'Gewinn- und Verlustkonto', keys: ['guv', 'gewinnundverlustkonto', 'gewinn', 'verlust', '8020'] },
};

export interface CounterSug {
  k: string;
  /** fett vorne: Kontonummer oder EBK/SBK/GuV */
  tag: string;
  name: string;
  /** was ins Feld kommt */
  fill: string;
}

/**
 * Vorschlaege beim Tippen des Gegenkontos – wie beim Buchungssatz ("verbin" -> Verbindlichkeiten aLL).
 * EBK/SBK/GuV zuerst, dann Konten der Aufgabe, dann alle anderen; das eigene Konto nie.
 */
export function suggestCounters(text: string, own: string, prefer: string[] = [], limit = 6): CounterSug[] {
  const raw = strip(text);
  const c = compact(raw);
  if (!c) return [];
  const special = Object.keys(SPECIAL).filter((k) => k !== own && SPECIAL[k].keys.some((x) => x.startsWith(c)));
  const found = searchAccounts(raw, 14).filter((k) => !SPECIAL[k] && k !== own);
  const rank = (k: string) => (prefer.includes(k) ? 0 : 1);
  const rest = found.map((k, i) => ({ k, i })).sort((a, b) => rank(a.k) - rank(b.k) || a.i - b.i).map((x) => x.k);
  return [...special, ...rest].slice(0, limit).map((k) =>
    SPECIAL[k] ? { k, tag: SPECIAL[k].tag, name: SPECIAL[k].name, fill: SPECIAL[k].tag } : { k, tag: k, name: ACC[k].name, fill: ACC[k].name },
  );
}
