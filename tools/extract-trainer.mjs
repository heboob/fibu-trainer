// Zieht die Lerninhalte aus dem alten Einzel-HTML-Trainer (public/klassisch.html)
// und schreibt sie als JSON fuer die neue App.
//
//   node tools/extract-trainer.mjs <trainer.html> <ziel.json>
//
// Es werden nur Daten-Literale ausgewertet (Objekte/Arrays), kein Programmcode.

import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';

const [, , src, dst] = process.argv;
if (!src || !dst) {
  console.error('Aufruf: node tools/extract-trainer.mjs <trainer.html> <ziel.json>');
  process.exit(1);
}

const html = readFileSync(src, 'utf8');
const start = html.indexOf('<script>');
const end = html.lastIndexOf('</script>');
const js = html.slice(start + 8, end);

/** Liest das Literal (Objekt/Array) nach `const NAME=` mit Klammerzaehlung. */
function literal(name) {
  const m = new RegExp(`(?:const|let)\\s+${name}\\s*=\\s*`).exec(js);
  if (!m) throw new Error(`${name} nicht gefunden`);
  let i = m.index + m[0].length;
  const open = js[i];
  if (open !== '{' && open !== '[') throw new Error(`${name} ist kein Literal`);
  let depth = 0;
  let quote = null;
  for (let j = i; j < js.length; j++) {
    const c = js[j];
    if (quote) {
      if (c === '\\') { j++; continue; }
      if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') { quote = c; continue; }
    if (c === '{' || c === '[') depth++;
    else if (c === '}' || c === ']') {
      depth--;
      if (depth === 0) return js.slice(i, j + 1);
    }
  }
  throw new Error(`${name}: Ende nicht gefunden`);
}

function value(name) {
  const code = literal(name);
  if (code.includes('${')) throw new Error(`${name} enthaelt Template-Ausdruecke`);
  return vm.runInNewContext(`(${code})`, Object.create(null), { timeout: 2000 });
}

const DATA = value('DATA');
const out = {
  accounts: DATA.acc,          // nr -> [Name, Typ, Kernkonto 0/1]
  chapters: DATA.chapters,     // [Kuerzel, Titel]
  items: DATA.items,           // Buchungssaetze aus Folien, Aufgaben, Klausuren
  examples: DATA.ex || {},     // nr -> Beispiele (Text)
  why: value('WHY'),
  alias: value('ALIAS'),
  full: value('FULL'),
  levels: value('LEVELS'),
  wq: value('WQ'),             // Auswahl- und Zahlenfragen
  oq: value('OQ'),             // offene Fragen mit Musterloesung
  gfx: value('GFX'),           // Zusatzaufgaben Grundfaelle
  gfex: value('GFEX'),         // Beispiel je Grundfall
  conf: value('CONF'),         // typische Verwechslungen
  pair: value('PAIR'),         // Lagerkonto <-> Aufwandskonto
  a4t: value('A4T'),           // T-Konten-Aufgaben (Klausur A4)
  pkd: value('PKD'),           // Inhalte der Probeklausuren (A1–A3)
};

/**
 * Pfeilsymbole sind schwer zu lesen – durch Woerter bzw. Gedankenstrich ersetzen:
 *   "Rücksendung → Storno"  -> "Rücksendung – Storno"
 *   "Bank ↑, Forderungen ↓" -> "Bank mehr, Forderungen weniger"
 */
function clean(s) {
  return s
    .replace(/\s*→\s*/g, ' – ')
    .replace(/\s*↑/g, ' mehr')
    .replace(/\s*↓/g, ' weniger')
    .replace(/ {2,}/g, ' ');
}
function deep(v) {
  if (typeof v === 'string') return clean(v);
  if (Array.isArray(v)) return v.map(deep);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x)]));
  return v;
}
for (const k of Object.keys(out)) out[k] = deep(out[k]);

writeFileSync(dst, JSON.stringify(out));
const n = (x) => (Array.isArray(x) ? x.length : Object.keys(x).length);
console.log(
  Object.entries(out).map(([k, v]) => `${k}: ${n(v)}`).join(' | '),
);
