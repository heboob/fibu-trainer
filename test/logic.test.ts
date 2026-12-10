import { describe, expect, it } from 'vitest';
import { searchAccounts } from '../src/domain/accounts';
import { Buchungssatz, checkBooking, hintLines } from '../src/domain/booking';
import { ACC, BYID, ITEMS, LEVELS } from '../src/domain/content';
import { eur, parseNum } from '../src/domain/format';
import { genBooking } from '../src/domain/generate';
import { TASKS, accountOrder, accountsAt, saldoOf, sbSide, stepItem } from '../src/domain/tkonto';
import type { Row } from '../src/domain/types';
import { formatAmount, resolveAccount } from '../src/ui/exercises/BookingEditor';
import { GF_ITEMS, gfClass } from '../src/domain/grundfall';
import { ALL_IDS, LESSONS, UNITS } from '../src/engine/course';
import { fromId } from '../src/engine/exercise';
import { TOPICS, TOPIC_IDS } from '../src/engine/topics';
import { emptyProgress, mergeProgress, pickPractice, statsOf, statusOf, streakOf } from '../src/store/progress';
import { review } from '../src/store/srs';
import { FrameCollector, decodeProgress, encodeProgress, toFrames } from '../src/store/transfer';

describe('Daten', () => {
  it('jeder Buchungssatz ist ausgeglichen und nutzt bekannte Konten', () => {
    const bad: string[] = [];
    for (const it of ITEMS) {
      for (const [k] of [...it.S, ...it.H]) if (!ACC[k]) bad.push(`${it.id}: unbekanntes Konto ${k}`);
      if (!it.none && !Buchungssatz.aus(it).istAusgeglichen()) bad.push(`${it.id}: Soll ≠ Haben`);
    }
    expect(bad).toEqual([]);
  });

  it('Level-Beispiele sind ausgeglichen', () => {
    for (const L of LEVELS) expect(new Buchungssatz(L.ex[1], L.ex[2]).istAusgeglichen(), L.t).toBe(true);
  });

  it('jede Kurs-ID ergibt eine Uebung', () => {
    const missing = ALL_IDS.filter((id) => !fromId(id));
    expect(missing).toEqual([]);
  });

  it('Kurs ist vollstaendig: jeder Buchungssatz kommt genau einmal vor', () => {
    const inCourse = LESSONS.flatMap((l) => l.pool).filter((id) => BYID[id]);
    expect(new Set(inCourse).size).toBe(inCourse.length);
    expect(inCourse.length).toBe(ITEMS.length);
    expect(UNITS.length).toBe(14);
    for (const l of LESSONS) expect(l.pool.length, l.id).toBeGreaterThan(0);
  });

  it('Grundfaelle werden erkannt', () => {
    expect(GF_ITEMS.length).toBeGreaterThan(15);
    expect(gfClass(BYID['F58-1'])).toBe('AT');
  });
});

describe('Themen-Uebersicht', () => {
  it('enthaelt genau die Aufgaben des Kurses, jede einmal', () => {
    expect([...TOPIC_IDS].sort()).toEqual([...ALL_IDS].sort());
    for (const t of TOPICS) {
      expect(t.sections.flatMap((s) => s.ids), t.id).toEqual(t.ids);
      for (const id of t.ids) expect(fromId(id), id).not.toBeNull();
    }
  });

  it('richtig / falsch / offen und Uebungsauswahl', () => {
    const p = emptyProgress();
    const ids = TOPICS.find((t) => t.id === 'level3')!.ids;
    p.cards[ids[0]] = { b: 3, d: 0, t: 1, n: 3, w: 0 }; // sitzt
    p.cards[ids[1]] = { b: 1, d: 0, t: 1, n: 1, w: 0 }; // richtig
    p.cards[ids[2]] = { b: 0, d: 0, t: 1, n: 2, w: 2 }; // falsch
    expect(statusOf(p, ids[1])).toBe('ok');
    expect(statusOf(p, ids[2])).toBe('bad');
    expect(statusOf(p, ids[3])).toBe('open');
    const s = statsOf(p, ids);
    expect([s.ok, s.bad, s.open, s.solid]).toEqual([2, 1, ids.length - 3, 1]);
    const pick = pickPractice(p, ids, 5, () => 0);
    expect(pick).toHaveLength(5);
    expect(pick).toContain(ids[2]); // Fehler kommen immer mit
    expect(pick).not.toContain(ids[0]); // was sicher sitzt, zuletzt
    // Reihenfolge wie im Skript
    expect([...pick].sort((a, b) => ids.indexOf(a) - ids.indexOf(b))).toEqual(pick);
  });
});

describe('T-Konten (A4)', () => {
  it('jeder Schritt ist ausgeglichen und nutzt bekannte Konten', () => {
    const bad: string[] = [];
    for (const t of TASKS)
      t.steps.forEach((st, i) => {
        for (const [k] of [...st.S, ...st.H]) if (!ACC[k]) bad.push(`${t.id}/${i}: Konto ${k}`);
        if (!new Buchungssatz(st.S, st.H).istAusgeglichen()) bad.push(`${t.id}/${i}: Soll ≠ Haben`);
      });
    expect(bad).toEqual([]);
  });

  it('nach allen Buchungen ergeben die Salden genau die Schlussbestände', () => {
    for (const t of TASKS) {
      const A = accountsAt(t, t.steps.length);
      for (const { k, v } of t.sb) {
        const s = saldoOf(A[k]);
        expect(s.v, `${t.id} ${k}`).toBeCloseTo(v, 2);
        expect(s.side, `${t.id} ${k} Seite`).toBe(sbSide(k));
      }
      // Erfolgskonten sind abgeschlossen (Saldo 0)
      for (const a of Object.values(A))
        if (['W', 'E'].includes(ACC[a.k]?.type ?? '')) expect(saldoOf(a).v, `${t.id} ${a.k} offen`).toBeCloseTo(0, 2);
      // GuV ist ausgeglichen (Gewinn aufs Eigenkapital gebucht)
      expect(saldoOf(A['8020']).v, `${t.id} GuV`).toBeCloseTo(0, 2);
    }
  });

  it('Schritte lassen sich als Buchungssatz prüfen', () => {
    const t = TASKS[0];
    const it0 = stepItem(t, 0);
    expect(checkBooking(it0, it0.S, it0.H).ok).toBe(true);
    expect(accountOrder(t)).toContain('8020');
    expect(accountOrder(t)).not.toContain('8010');
  });
});

describe('Zahlen', () => {
  it('liest deutsche Schreibweisen', () => {
    expect(parseNum('1.234,56')).toBe(1234.56);
    expect(parseNum('1.200')).toBe(1200);
    expect(parseNum('1234.5')).toBe(1234.5);
    expect(parseNum('−23.000')).toBe(-23000);
    expect(parseNum('500 €')).toBe(500);
    expect(parseNum('abc')).toBeNaN();
    expect(eur(11662)).toBe('11.662');
    expect(eur(313.74)).toBe('313,74');
  });
});

describe('Eingabe Buchungssatz', () => {
  it('Betrag bekommt Tausenderpunkte beim Tippen', () => {
    expect(formatAmount('10000')).toBe('10.000');
    expect(formatAmount('1234567')).toBe('1.234.567');
    expect(formatAmount('1234,567')).toBe('1.234,56');
    expect(formatAmount('10.0000')).toBe('100.000');
    expect(formatAmount('007')).toBe('7');
    expect(formatAmount(',5')).toBe('0,5');
  });
  it('getippter Kontotext wird aufgelöst', () => {
    expect(resolveAccount('2600')).toBe('2600');
    expect(resolveAccount('2600 Vorsteuer')).toBe('2600');
    expect(resolveAccount('Vorsteuer')).toBe('2600');
    expect(resolveAccount('xyz')).toBeNull();
  });
});

describe('Kontosuche', () => {
  it('findet nach Nummer, Name und Abkuerzung', () => {
    expect(searchAccounts('2800')[0]).toBe('2800');
    expect(searchAccounts('vst')[0]).toBe('2600');
    expect(searchAccounts('ust')).toContain('4800');
    expect(searchAccounts('bank')[0]).toBe('2800');
    expect(searchAccounts('verbindlichkeiten')).toContain('4400');
  });
});

describe('Buchungssatz pruefen', () => {
  const it91 = BYID['F93-1']; // 2280 100, 2600 19 an 4400 119 (alt: 6080 erlaubt)

  it('richtig, Reihenfolge egal', () => {
    expect(checkBooking(it91, [['2600', 19], ['2280', 100]], [['4400', 119]]).ok).toBe(true);
  });

  it('Alternativkonto wird akzeptiert', () => {
    expect(checkBooking(it91, [['6080', 100], ['2600', 19]], [['4400', 119]]).ok).toBe(true);
  });

  it('vertauscht', () => {
    const r = checkBooking(it91, [['4400', 119]], [['2280', 100], ['2600', 19]]);
    expect(r.ok).toBe(false);
    expect(r.cat).toBe('Soll und Haben vertauscht');
  });

  it('Brutto statt netto wird erklaert', () => {
    const r = checkBooking(it91, [['2280', 119], ['2600', 19]], [['4400', 119]]);
    expect(r.ok).toBe(false);
    const row = r.rows.find((x) => x.k === '2280')!;
    expect(row.st).toBe('warn');
    expect(row.c).toContain('Bruttobetrag');
  });

  it('Vorsteuer/Umsatzsteuer verwechselt', () => {
    const r = checkBooking(it91, [['2280', 100], ['4800', 19]], [['4400', 119]]);
    expect(r.cat).toBe('Vorsteuer/Umsatzsteuer verwechselt');
    const hints = hintLines(it91, r.rows);
    expect(hints.some((h) => h.st === 'bad')).toBe(true);
  });

  it('Forderung/Verbindlichkeit nur melden, wenn wirklich vertauscht', () => {
    // Loesung mit 2400 und 4400 – Fehler liegt woanders
    const it2 = { ...it91, id: 'x', S: [['2400', 100], ['2600', 19]] as Row[], H: [['4400', 119]] as Row[] };
    const r = checkBooking(it2, [['2400', 100], ['2600', 20]], [['4400', 119]]);
    expect(r.cat).not.toBe('Forderung/Verbindlichkeit verwechselt');
    const r2 = checkBooking(it91, [['2280', 100], ['2600', 19]], [['2400', 119]]);
    expect(r2.cat).toBe('Forderung/Verbindlichkeit verwechselt');
  });

  it('keine Buchung', () => {
    const none = ITEMS.find((x) => x.none)!;
    expect(checkBooking(none, [], [], true).ok).toBe(true);
    expect(checkBooking(it91, [], [], true).ok).toBe(false);
  });

  it('Zufallsaufgaben sind ausgeglichen', () => {
    for (let i = 0; i < 300; i++) {
      const g = genBooking(i % 2 === 0);
      expect(Buchungssatz.aus(g).istAusgeglichen(), g.q).toBe(true);
    }
  });
});

describe('Fortschritt', () => {
  it('Karteikasten', () => {
    let c = review(undefined, true, 100, 0);
    expect([c.b, c.d]).toEqual([1, 101]);
    c = review(c, true, 101, 1);
    expect([c.b, c.d]).toEqual([2, 104]);
    c = review(c, false, 104, 2);
    expect([c.b, c.d, c.w]).toEqual([0, 104, 1]);
  });

  it('Serie zaehlt aufeinanderfolgende Tage', () => {
    const p = emptyProgress();
    p.xp = { '100': 10, '99': 20, '98': 10, '96': 10 };
    expect(streakOf(p, 100)).toEqual({ days: 3, today: true });
    expect(streakOf(p, 101)).toEqual({ days: 3, today: false });
    expect(streakOf(p, 102).days).toBe(0);
  });

  it('Zusammenfuehren nimmt den neueren Stand', () => {
    const a = emptyProgress();
    const b = emptyProgress();
    a.cards.x = { b: 1, d: 5, t: 10, n: 1, w: 0 };
    b.cards.x = { b: 0, d: 6, t: 20, n: 2, w: 1 };
    b.cards.y = { b: 3, d: 9, t: 5, n: 3, w: 0 };
    a.xp = { '100': 10 };
    b.xp = { '100': 30, '101': 10 };
    const m = mergeProgress(a, b);
    expect(m.cards.x.t).toBe(20);
    expect(m.cards.y.b).toBe(3);
    expect(m.xp).toEqual({ '100': 30, '101': 10 });
  });

  it('QR-Uebertragung: verpacken, zerlegen, sammeln, entpacken', async () => {
    const p = emptyProgress();
    for (const id of ALL_IDS) p.cards[id] = { b: 3, d: 20500, t: 12345, n: 4, w: 1 };
    p.lessons['level1-1'] = { n: 2, acc: 0.9, t: 999 };
    p.xp = { '20480': 25 };
    p.err = { 'Steuer vergessen': 3 };
    const code = await encodeProgress(p);
    const frames = toFrames(code);
    const col = new FrameCollector();
    // Teile in beliebiger Reihenfolge und doppelt
    [...frames].reverse().forEach((f) => col.add(f));
    col.add(frames[0]);
    const back = await decodeProgress(col.result()!);
    expect(Object.keys(back.cards).length).toBe(ALL_IDS.length);
    expect(back.lessons['level1-1']).toEqual({ n: 2, acc: 0.9, t: 999 });
    expect(back.err).toEqual({ 'Steuer vergessen': 3 });
    console.log(`Voller Stand: ${code.length} Zeichen in ${frames.length} QR-Codes`);
  });

  it('QR-Bilder lassen sich mit jsQR wieder lesen', async () => {
    const QRCode = (await import('qrcode')).default;
    const { PNG } = await import('pngjs');
    const jsQR = (await import('jsqr')).default;
    const p = emptyProgress();
    // realistischer, schlecht komprimierbarer Stand: unterschiedliche Werte je Aufgabe
    ALL_IDS.forEach((id, i) => (p.cards[id] = { b: i % 7, d: 20400 + (i % 40), t: 100000 + i * 37, n: 1 + (i % 5), w: i % 3 }));
    const frames = toFrames(await encodeProgress(p));
    const col = new FrameCollector();
    for (const f of frames) {
      const png = PNG.sync.read(await QRCode.toBuffer(f, { errorCorrectionLevel: 'L', margin: 2, scale: 4 }));
      const res = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
      expect(res?.data).toBe(f);
      col.add(res!.data);
    }
    const back = await decodeProgress(col.result()!);
    expect(Object.keys(back.cards).length).toBe(ALL_IDS.length);
    console.log(`Realistischer Vollstand: ${frames.length} QR-Codes`);
  });
});
