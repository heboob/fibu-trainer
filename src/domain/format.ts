/** 1234.5 -> "1.234,50", ganze Zahlen ohne Nachkommastellen: 1200 -> "1.200". */
export function eur(x: number): string {
  const neg = x < 0;
  const [int, dec] = (Math.round(Math.abs(x) * 100) / 100).toFixed(2).split('.');
  const s = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (dec === '00' ? '' : ',' + dec);
  return (neg ? '−' : '') + s;
}

/**
 * Liest deutsche und englische Zahlenschreibweisen:
 * "1.234,56", "1234,56", "1.234", "1234.5", "-23.000", "500 €".
 * Gibt NaN zurueck, wenn nichts Sinnvolles drinsteht.
 */
export function parseNum(input: string): number {
  let s = String(input ?? '').trim().replace(/€|eur/gi, '').replace(/\s/g, '');
  if (!s) return NaN;
  if (/^[-−–]/.test(s)) {
    const r = parseNum(s.replace(/^[-−–]+/, ''));
    return Number.isNaN(r) ? NaN : -r;
  }
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  if (!/^\d*\.?\d+$/.test(s)) return NaN;
  return parseFloat(s);
}

export const near = (a: number, b: number) => Math.abs(a - b) < 0.006;

/** Fuer die Suche: klein, ohne Satzzeichen, Umlaute bleiben. */
export function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9äöü ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
