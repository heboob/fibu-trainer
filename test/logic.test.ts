import { describe, expect, it } from 'vitest';
import { searchAccounts } from '../src/domain/accounts';
import { Buchungssatz, checkBooking, hintLines } from '../src/domain/booking';
import { ACC, BYID, ITEMS, LEVELS } from '../src/domain/content';
import { eur, parseNum } from '../src/domain/format';
import { genBooking } from '../src/domain/generate';
import { TASKS, accountOrder, accountsAt, saldoOf, sbSide, stepItem } from '../src/domain/tkonto';
import type { Row } from '../src/domain/types';
import { formatAmount, resolveAccount } from '../src/ui/exercises/BookingEditor';
import { dhbwGrade } from '../src/domain/dhbw';
import { thinkClosing, thinkOpening, thinkStep } from '../src/domain/think';
import { EXAM_TASKS, PRACTICE_TASKS, TASKS as A4_TASKS, accountsAt, sbSide } from '../src/domain/tkonto';
import { SKRIPT_TASKS } from '../src/domain/skript';
import { ACC as ACC_ALL } from '../src/domain/content';
import { ASK, CTX, LOOSE, PKD_Q, Q } from '../src/data/wording';
import raw from '../src/data/trainer.json';
import { A4T, ITEMS, PKD } from '../src/domain/content';
import { a4Solution, afaPlan, buildExam, scoreExam, type Answer, type ExamItem } from '../src/domain/exam';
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
    for (const t of EXAM_TASKS) {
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

describe('DHBW-Noten (Studienbereich Wirtschaft, Tabelle 05.07.2022)', () => {
  const g = (p: number, max: number) => dhbwGrade(p, max).text;
  it('60-Punkte-Spalte', () => {
    expect(g(60, 60)).toBe('1,0');
    expect(g(59.5, 60)).toBe('1,0');
    expect(g(59, 60)).toBe('1,1');
    expect(g(58.5, 60)).toBe('1,1');
    expect(g(57, 60)).toBe('1,3');
    expect(g(52.5, 60)).toBe('1,7');
    expect(g(40, 60)).toBe('3,0');
    expect(g(39.5, 60)).toBe('3,0');
    expect(g(30.5, 60)).toBe('3,9');
    expect(g(30, 60)).toBe('4,0');
    expect(g(29.5, 60)).toBe('4,1');
    expect(g(28.5, 60)).toBe('4,1');
    expect(g(28, 60)).toBe('4,2');
    expect(g(20.5, 60)).toBe('4,9');
    expect(g(20, 60)).toBe('5,0');
    expect(dhbwGrade(30, 60).passed).toBe(true);
    expect(dhbwGrade(29.5, 60).passed).toBe(false);
  });
  it('100-Punkte-Spalte', () => {
    expect(g(98.5, 100)).toBe('1,0');
    expect(g(97, 100)).toBe('1,1');
    expect(g(95.5, 100)).toBe('1,2');
    expect(g(93.5, 100)).toBe('1,3');
    expect(g(50, 100)).toBe('4,0');
    expect(g(47, 100)).toBe('4,1');
    expect(g(46.5, 100)).toBe('4,2');
    expect(g(33.5, 100)).toBe('4,9');
    expect(g(33, 100)).toBe('5,0');
  });
});

describe('Klausuren', () => {
  const perfect = (items: ExamItem[]): Record<number, Answer> =>
    Object.fromEntries(
      items.map((x, i): [number, Answer] => {
        const slots = (rows: Row[]) => rows.map(([k, v]) => ({ k, text: '', amt: String(v).replace('.', ',') }));
        if (x.kind === 'gfc') return [i, { kind: 'gfc', v: x.gf! }];
        if (x.kind === 'num') return [i, { kind: 'num', v: String(x.a) }];
        if (x.kind === 'open') return [i, { kind: 'open', text: 'x', self: 2 }];
        if (x.kind === 'bs') return [i, x.none ? { kind: 'bs', S: [], H: [], none: true } : { kind: 'bs', S: slots(x.S!), H: slots(x.H!) }];
        if (x.kind === 'afa') return [i, { kind: 'afa', X: '100000', rows: afaPlan(100000).map((r) => [String(r.a).replace('.', ','), String(r.rw).replace('.', ',')]) }];
        return [i, { kind: 'a4', entries: a4Solution(x.task!).map((e) => ({ k: e.k, side: e.side, amt: String(e.v).replace('.', ',') })) }];
      }),
    );

  it('Zufallsklausur hat 60 Punkte und ist jedes Mal anders', () => {
    const a = buildExam('ZK');
    const b = buildExam('ZK');
    for (const items of [a, b]) {
      expect(items.reduce((s, x) => s + x.p, 0)).toBeCloseTo(60, 6);
      expect(items.filter((x) => x.part === 'A3').length).toBe(8);
      expect(items.filter((x) => x.kind === 'a4').length).toBe(1);
    }
    expect(a.map((x) => x.q).join('|')).not.toBe(b.map((x) => x.q).join('|'));
  });

  it('perfekte Antworten ergeben volle Punkte und 1,0', () => {
    for (const id of ['ZK', 'PK1', 'PK2', 'AK1', 'AK2', 'AK3']) {
      const items = buildExam(id);
      const s = scoreExam(id, items, perfect(items));
      expect(s.pts, id).toBe(s.max);
      expect(s.grade.text, id).toBe('1,0');
    }
  });

  it('nichts beantwortet ergibt 0 Punkte und 5,0', () => {
    const items = buildExam('ZK');
    const s = scoreExam('ZK', items, {});
    expect(s.pts).toBe(0);
    expect(s.grade.text).toBe('5,0');
  });

  it('Folgefehler: falscher A3-Buchungssatz, richtig übertragen, zählt in A4', () => {
    const items = buildExam('AK1');
    const ans = perfect(items);
    const j = items.findIndex((x) => x.kind === 'bs' && x.task === 'T3');
    const x = items[j];
    // falsches, aber ausgeglichenes Gegenkonto: 2880 statt dem ersten Haben-Konto
    const wrongH: Row[] = x.H!.map(([k, v], i) => [i === 0 ? (k === '2880' ? '2800' : '2880') : k, v]);
    ans[j] = { kind: 'bs', S: x.S!.map(([k, v]) => ({ k, text: '', amt: String(v) })), H: wrongH.map(([k, v]) => ({ k, text: '', amt: String(v) })) };
    const a4i = items.findIndex((y) => y.kind === 'a4');
    const a4 = ans[a4i] as Extract<Answer, { kind: 'a4' }>;
    // in A4 genau die eigene (falsche) Buchung uebertragen
    const sol = a4Solution('T3');
    const own = sol.filter((e) => e.step === x.step);
    const rest = a4.entries.filter((e) => !own.some((o) => o.k === e.k && o.side === e.side && Math.abs(parseFloat(e.amt.replace(',', '.')) - o.v) < 0.01));
    ans[a4i] = { kind: 'a4', entries: [...rest, ...x.S!.map(([k, v]) => ({ k, side: 'S' as const, amt: String(v) })), ...wrongH.map(([k, v]) => ({ k, side: 'H' as const, amt: String(v) }))] };
    const s = scoreExam('AK1', items, ans);
    expect(s.items[a4i].a4!.ff).toBe(1);
    expect(s.items[a4i].pts).toBe(items[a4i].p);
    expect(s.items[j].pts).toBeLessThan(items[j].p);
  });
});

describe('Zuschauen (Lösungsweg)', () => {
  const key = (k: string, side: string, v: number) => `${k}|${side}|${v.toFixed(2)}`;
  const posts = (th: { k?: string; side?: string; v?: number }[]) => th.filter((x) => x.k).map((x) => key(x.k!, x.side!, x.v!)).sort();
  it('macht jeden Schritt genau mit den Einträgen der Lösung vor', () => {
    for (const t of A4_TASKS) {
      expect(posts(thinkOpening(t)), t.id).toEqual(t.acc.filter((a) => a.s && !a.pre).map((a) => key(a.k, a.s, a.v)).sort());
      t.steps.forEach((st, i) => {
        for (const given of [true, false]) {
          const th = thinkStep(t, i, given, st.q);
          expect(posts(th), `${t.id}#${i}`).toEqual([...st.S.map(([k, v]) => key(k, 'S', v)), ...st.H.map(([k, v]) => key(k, 'H', v))].sort());
          for (const x of th) expect(x.t, `${t.id}#${i}`).not.toMatch(/undefined|NaN|[→↑↓]/);
        }
      });
      expect(posts(thinkClosing(t)), t.id).toEqual(t.sb.map((x) => key(x.k, sbSide(x.k), x.v)).sort());
    }
  });
  it('Themen zeigen nur die T-Konten-Übungen, keine Klausuren', () => {
    expect(PRACTICE_TASKS.length).toBeGreaterThan(0);
    for (const t of PRACTICE_TASKS) expect(t.t).not.toMatch(/klausur/i);
  });
});

describe('Aufgabentexte', () => {
  const ids = new Set((raw as { items: { id: string }[] }).items.map((i) => i.id));
  it('jede Umformulierung gehört zu einer Aufgabe', () => {
    for (const k of [...Object.keys(Q), ...Object.keys(ASK), ...Object.keys(CTX), ...LOOSE]) expect(ids.has(k), k).toBe(true);
    for (const k of Object.keys(PKD_Q)) {
      const [f, j] = k.split('#');
      expect(PKD[f]?.A3[+j], k).toBeTruthy();
    }
  });
  it('keine Belegkürzel, kein EUR, Euro mit Leerzeichen', () => {
    const texts = [
      ...ITEMS.flatMap((i) => [i.q, i.ctx ?? '', i.ask ?? '']),
      ...A4T.flatMap((t) => [t.ctx, ...t.abl, ...t.steps.map((s) => s.q)]),
      ...Object.values(PKD).flatMap((f) => f.A3.map((o) => o.q)),
    ];
    for (const t of texts) {
      expect(t, t).not.toMatch(/\blt\.|\bEUR\b|\d€|iHV|\[(ER|AR) \d+\]|SB [\d.]+ [<>]/);
    }
  });
  it('einzelne Lektionsaufgaben beginnen nicht mit alter Nummerierung', () => {
    for (const i of ITEMS) expect(i.q, i.id).not.toMatch(/^(\d+[.)]|[a-z]\)|\(\d+\))\s/);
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

describe('Skript-Aufgaben (T-Konten aus dem Skript)', () => {
  it('17 Aufgaben, alle in den Themen, keine in der Zufallsklausur', () => {
    expect(SKRIPT_TASKS.length).toBe(17);
    for (const t of SKRIPT_TASKS) {
      expect(PRACTICE_TASKS.some((p) => p.id === t.id), t.id).toBe(true);
      expect(EXAM_TASKS.some((p) => p.id === t.id), t.id).toBe(false);
    }
  });
  it('jede Buchung ist ausgeglichen und nutzt bekannte Konten', () => {
    for (const t of SKRIPT_TASKS)
      t.steps.forEach((st, i) => {
        const s = st.S.reduce((a, [, v]) => a + v, 0);
        const h = st.H.reduce((a, [, v]) => a + v, 0);
        expect(Math.abs(s - h), `${t.id}#${i}`).toBeLessThan(0.005);
        for (const [k] of [...st.S, ...st.H]) expect(ACC_ALL[k], `${t.id}#${i} ${k}`).toBeTruthy();
      });
  });
  it('nach allen Buchungen stimmen die Schlussbestände', () => {
    for (const t of SKRIPT_TASKS) {
      const A = accountsAt(t, t.steps.length, true);
      for (const { k, v } of t.sb) {
        const a = A[k];
        const s = a.S.reduce((x, e) => x + e.v, 0);
        const h = a.H.reduce((x, e) => x + e.v, 0);
        const side = sbSide(k);
        // Saldo steht auf der Seite des Schlussbestands
        expect(Math.abs((side === 'H' ? s - h : h - s) - v), `${t.id} ${k}`).toBeLessThan(0.005);
      }
      // GuV-Konto ist nach dem Abschluss ausgeglichen
      if (t.gew != null) {
        const g = A['8020'];
        expect(Math.abs(g.S.reduce((x, e) => x + e.v, 0) - g.H.reduce((x, e) => x + e.v, 0)), t.id).toBeLessThan(0.005);
      }
    }
  });
});
