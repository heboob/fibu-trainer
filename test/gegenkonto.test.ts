import { describe, expect, it } from 'vitest';
import { countersOf, counterText, labelOk, suggestCounters } from '../src/domain/gegenkonto';
import { TASKS } from '../src/domain/tkonto';

describe('Gegenkonto', () => {
  it('erkennt EBK, SBK und GuV in ueblichen Schreibweisen', () => {
    for (const x of ['EBK', 'ebk', 'AB', 'Eröffnungsbilanzkonto', '8000', 'EB']) expect(labelOk(x, ['8000']), x).toBe(true);
    for (const x of ['SBK', 'Schlussbilanzkonto', '8010', 'SB']) expect(labelOk(x, ['8010']), x).toBe(true);
    for (const x of ['GuV', 'G+V', 'GuV-Konto', '8020', 'Gewinn- und Verlustkonto']) expect(labelOk(x, ['8020']), x).toBe(true);
  });

  it('verwechselt EBK und SBK nicht', () => {
    expect(labelOk('SBK', ['8000'])).toBe(false);
    expect(labelOk('EBK', ['8010'])).toBe(false);
    expect(labelOk('GuV', ['8010'])).toBe(false);
  });

  it('nimmt Nummer, Name und Abkuerzungen, mit oder ohne Nummer des Geschaeftsfalls', () => {
    for (const x of ['Bank', '2800', '1) Bank', '(1) Bank', '1 Bank', 'an Bank', 'BK', 'Kreditinstitute', '2800 Bank']) expect(labelOk(x, ['2800']), x).toBe(true);
    for (const x of ['Verb. LL', 'Verbindlichkeiten aLL', 'VLL', '4400', 'Verb', 'Verbindlichkeiten aus Lieferungen und Leistungen']) expect(labelOk(x, ['4400']), x).toBe(true);
    for (const x of ['Ford. LL', 'Forderungen', 'FLL']) expect(labelOk(x, ['2400']), x).toBe(true);
    for (const x of ['Prov.ertr.', 'Provisionserträge', 'Provisionsertraege']) expect(labelOk(x, ['5410']), x).toBe(true);
    for (const x of ['AfR', 'Aufwendungen für Rohstoffe', 'Rohstoffaufwand']) expect(labelOk(x, ['6000']), x).toBe(true);
    expect(labelOk('EK', ['3000'])).toBe(true);
    expect(labelOk('USt', ['4800'])).toBe(true);
  });

  it('lehnt falsche Konten ab', () => {
    expect(labelOk('Kasse', ['2800'])).toBe(false);
    expect(labelOk('2880', ['2800'])).toBe(false);
    expect(labelOk('Rohstoffe', ['6000'])).toBe(false);
    expect(labelOk('Vorsteuer', ['4800'])).toBe(false);
    expect(labelOk('Verlust', ['4400'])).toBe(false);
    expect(labelOk('', ['2800'])).toBe(false);
    expect(labelOk('x', ['2800'])).toBe(false);
  });

  it('bei mehreren Gegenkonten reicht "div." oder eines davon', () => {
    expect(labelOk('div.', ['6000', '2600'])).toBe(true);
    expect(labelOk('Diverse', ['6000', '2600'])).toBe(true);
    expect(labelOk('Vorsteuer', ['6000', '2600'])).toBe(true);
    expect(labelOk('div.', ['2800'])).toBe(false);
  });

  it('jede Musterbeschriftung (Zuschauen) besteht die eigene Pruefung', () => {
    for (const t of TASKS) {
      t.steps.forEach((st, i) => {
        for (const side of ['S', 'H'] as const)
          for (const [k] of side === 'S' ? st.S : st.H) {
            const cs = countersOf(t, i, k, side);
            expect(cs.length, `${t.id} Schritt ${i} ${k}`).toBeGreaterThan(0);
            expect(labelOk(counterText(cs), cs), `${t.id} Schritt ${i} ${k}: ${counterText(cs)}`).toBe(true);
            // und ebenso jedes einzelne Gegenkonto
            for (const c of cs) expect(labelOk(counterText([c]), cs), `${t.id} ${c}`).toBe(true);
          }
      });
    }
    expect(labelOk(counterText(['8000']), ['8000'])).toBe(true);
    expect(labelOk(counterText(['8010']), ['8010'])).toBe(true);
  });
});

describe('Gegenkonto-Vorschlaege', () => {
  it('"verbin" schlaegt Verbindlichkeiten vor, Konten der Aufgabe zuerst', () => {
    const s = suggestCounters('verbin', '2000', ['2000', '4400']);
    expect(s[0].k).toBe('4400');
    expect(s[0].fill).toMatch(/^Verbindlichkeiten/);
  });
  it('EBK, SBK und GuV kommen vorn, das eigene Konto nie', () => {
    expect(suggestCounters('eb', '2800')[0].fill).toBe('EBK');
    expect(suggestCounters('sb', '2800')[0].fill).toBe('SBK');
    expect(suggestCounters('gu', '6000')[0].fill).toBe('GuV');
    expect(suggestCounters('bank', '2800').some((x) => x.k === '2800')).toBe(false);
    expect(suggestCounters('1) ban', '0800')[0].k).toBe('2800');
    expect(suggestCounters('', '0800')).toEqual([]);
  });
  it('jeder uebernommene Vorschlag besteht die Pruefung fuer genau dieses Konto', () => {
    for (const t of TASKS)
      for (const k of new Set(t.steps.flatMap((st) => [...st.S, ...st.H].map(([x]) => x)))) {
        const x = suggestCounters(String(k), '', []).find((y) => y.k === k);
        expect(x, k).toBeTruthy();
        expect(labelOk(x!.fill, [k]), `${k} ${x!.fill}`).toBe(true);
      }
  });
});
