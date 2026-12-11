import { analyze, checkBooking } from './booking';
import { BYID, ITEMS, OQ, PKD } from './content';
import { dhbwGrade, type Grade } from './dhbw';
import { eur, near, parseNum } from './format';
import { GFN, GF_ITEMS, gfExplain, gfText, type GF } from './grundfall';
import { EXAM_TASKS, TASK_BY_ID, sbSide } from './tkonto';
import type { Item, Row, Side } from './types';

/** Eine Aufgabe in der Klausur. */
export interface ExamItem {
  part: string;
  kind: 'gfc' | 'open' | 'num' | 'bs' | 'afa' | 'a4';
  /** Punkte */
  p: number;
  q: string;
  /** gfc */
  gf?: GF;
  /** Musterloesung (HTML) fuer gfc/open/num */
  sol?: string;
  /** num */
  a?: number;
  /** bs */
  ctx?: string;
  S?: Row[];
  H?: Row[];
  note?: string;
  none?: boolean;
  /** a4: Aufgabe; bs: Schritt einer A4-Aufgabe (fuer Folgefehler) */
  task?: string;
  step?: number;
}

export interface ExamPart {
  k: string;
  t: string;
  p: number;
}

export interface ExamDef {
  id: string;
  t: string;
  d: string;
  /** bei jedem Start neu gemischt */
  random: boolean;
  parts: ExamPart[];
}

export const EXAM_MINUTES = 60;

export const EXAM_DEFS: ExamDef[] = [
  {
    id: 'ZK',
    t: 'Zufallsklausur',
    d: 'Aufbau wie die echte Klausur, aber bei jedem Start neu gemischt: Grundfälle, offene Fragen, ein Eigenkapitalvergleich mit neuen Zahlen, acht Buchungssätze aus Folien, Übungen und Probeklausuren und eine zufällige T-Konten-Aufgabe.',
    random: true,
    parts: [
      { k: 'A1', t: 'Bilanzveränderungen', p: 7 },
      { k: 'A2', t: 'Inventur, Eigenkapitalvergleich, Jahresabschluss', p: 8 },
      { k: 'A3', t: 'Buchungssätze', p: 16 },
      { k: 'A4', t: 'T-Konten und Abschluss', p: 29 },
    ],
  },
  ...(['PK1', 'PK2'] as const).map((id, n) => {
    const f = PKD[id === 'PK1' ? 'f1' : 'f2'];
    const pts = (l: { p: number }[]) => l.reduce((a, o) => a + o.p, 0);
    return {
      id,
      t: `Probeklausur ${n + 1}`,
      d: `Probeklausur ${n + 1} im Original (Werkstoffe ${n === 0 ? 'bestandsorientiert' : 'aufwandsorientiert'}): Grundfälle, Wissensfragen, acht Buchungssätze und die T-Konten-Aufgabe dazu.`,
      random: false,
      parts: [
        { k: 'A1', t: 'Bilanzveränderungen', p: pts(f.A1) },
        { k: 'A2', t: 'Inventur, Eigenkapitalvergleich, Jahresabschluss', p: pts(f.A2) },
        { k: 'A3', t: 'Buchungssätze', p: pts(f.A3) },
        { k: 'A4', t: 'T-Konten und Abschluss', p: 29 },
      ],
    };
  }),
  {
    id: 'AK1',
    t: 'Altklausur Mai 2020',
    d: 'Originalklausur WWI2019E vom 29.05.2020.',
    random: false,
    parts: [
      { k: 'A1', t: 'Zeitliche Abgrenzung: Miete', p: 6 },
      { k: 'A2', t: 'Zeitliche Abgrenzung: Lizenz', p: 6 },
      { k: 'A3', t: 'Geschäftsfälle', p: 20 },
      { k: 'A4', t: 'Buchen auf T-Konten', p: 28 },
    ],
  },
  {
    id: 'AK2',
    t: 'Altklausur Sept. 2020',
    d: 'Nachklausur WWI2019E vom 07.09.2020.',
    random: false,
    parts: [
      { k: 'A1', t: 'Zeitliche Abgrenzung: Miete', p: 6 },
      { k: 'A2', t: 'Zeitliche Abgrenzung: Lizenz', p: 6 },
      { k: 'A3', t: 'Geschäftsfälle', p: 20 },
      { k: 'A4', t: 'Buchen auf T-Konten', p: 28 },
    ],
  },
  {
    id: 'AK3',
    t: 'Altklausur Juni 2021',
    d: 'Onlineklausur WWI2020E vom 11.06.2021. Aufgabe 1 (Darlehenszinsen) fehlt, weil in der Klausur kein Betrag steht.',
    random: false,
    parts: [
      { k: 'A2', t: 'Abschreibungsplan', p: 10 },
      { k: 'A3', t: 'Geschäftsfälle', p: 16 },
      { k: 'A4', t: 'Buchen auf T-Konten', p: 28 },
    ],
  },
];

export const EXAM_BY_ID: Record<string, ExamDef> = Object.fromEntries(EXAM_DEFS.map((e) => [e.id, e]));
export const examMax = (d: ExamDef) => d.parts.reduce((a, p) => a + p.p, 0);

type Rand = () => number;
const shuffle = <T,>(a: T[], r: Rand) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};
const between = (a: number, b: number, r: Rand) => a + Math.floor(r() * (b - a + 1));
const E = (x: number) => `${eur(x)} €`;

/** Eigenkapitalvergleich mit neuen Zahlen. */
export function genEkVergleich(r: Rand): { q: string; a: number; sol: string } {
  const a = between(100, 900, r) * 1000;
  const g = between(-40, 120, r) * 1000;
  const en = between(5, 60, r) * 1000;
  const ei = [0, 0, between(5, 40, r) * 1000][Math.floor(r() * 3)];
  const e = a + g - en + ei;
  return {
    q: `Eigenkapital am Jahresanfang ${E(a)}, am Jahresende ${E(e)}. Privatentnahmen im Jahr: ${E(en)}${ei ? `, Privateinlagen: ${E(ei)}` : ''}. Wie hoch ist der Gewinn? (Verlust als negative Zahl)`,
    a: g,
    sol: `EK Ende − EK Anfang = ${E(e - a)}. + Entnahmen ${E(en)}${ei ? ` − Einlagen ${E(ei)}` : ''} = <b>${E(g)}</b>. Entnahmen haben das EK gesenkt, also wieder dazurechnen; Einlagen haben es erhöht, also abziehen.`,
  };
}

/** Abschreibungsplan: 6 Jahre degressiv 25 %, dann linear (Restwert / 4). */
export function afaPlan(X: number): { a: number; rw: number }[] {
  const r: { a: number; rw: number }[] = [];
  let R = X;
  const c2 = (x: number) => Math.round(x * 100) / 100;
  for (let n = 1; n <= 10; n++) {
    const a = n <= 6 ? c2(R * 0.25) : n === 10 ? R : c2(r[5].rw / 4);
    R = c2(R - a);
    r.push({ a, rw: R });
  }
  return r;
}

const bsFromItem = (part: string, it: Item, p: number): ExamItem => ({
  part,
  kind: 'bs',
  p,
  q: it.q,
  ctx: it.ctx,
  S: it.S,
  H: it.H,
  note: it.note,
  none: !!it.none,
});

/** Stellt eine Klausur zusammen (Zufallsklausur: jedes Mal neu). */
export function buildExam(defId: string, r: Rand = Math.random): ExamItem[] {
  const out: ExamItem[] = [];
  if (defId === 'ZK') {
    // A1: vier Grundfaelle + eine offene Frage
    const gfPool: ExamItem[] = [
      ...GF_ITEMS.map((x) => ({ part: 'A1', kind: 'gfc' as const, p: 1, q: gfText(x.it), gf: x.gf, sol: `<b>${GFN[x.gf]}</b>: ${gfExplain(x.it).join(', ')}.` })),
      ...Object.values(PKD).flatMap((f) => f.A1.filter((o) => o.kind === 'gfc').map((o) => ({ part: 'A1', kind: 'gfc' as const, p: 1, q: o.q, gf: o.gf as GF, sol: o.sol }))),
    ];
    const seen = new Set<string>();
    for (const x of shuffle(gfPool, r)) {
      if (seen.has(x.q)) continue;
      seen.add(x.q);
      out.push(x);
      if (seen.size === 4) break;
    }
    const openGf = [
      ...OQ.filter((q) => q.k === 'Grundfälle').map((q) => ({ q: q.q, sol: q.sol })),
      ...Object.values(PKD).flatMap((f) => f.A1.filter((o) => o.kind === 'open').map((o) => ({ q: o.q, sol: o.sol }))),
    ];
    const og = openGf[Math.floor(r() * openGf.length)];
    out.push({ part: 'A1', kind: 'open', p: 3, q: og.q, sol: og.sol });

    // A2: Eigenkapitalvergleich (2 P.) + offene Fragen (6 P.)
    const ek = genEkVergleich(r);
    out.push({ part: 'A2', kind: 'num', p: 2, q: ek.q, a: ek.a, sol: ek.sol });
    const openPool = shuffle(
      [
        ...OQ.filter((q) => q.k !== 'Grundfälle' && q.k !== 'Eigenkapitalvergleich').map((q) => ({ q: q.q, sol: q.sol, p: q.p })),
        ...Object.values(PKD).flatMap((f) => f.A2.filter((o) => o.kind === 'open').map((o) => ({ q: o.q, sol: o.sol, p: o.p }))),
      ],
      r,
    );
    let left = 6;
    for (const o of openPool) {
      if (o.p <= left) {
        out.push({ part: 'A2', kind: 'open', p: o.p, q: o.q, sol: o.sol });
        left -= o.p;
      }
      if (!left) break;
    }
    if (left > 0) {
      const o = openPool.find((x) => !out.some((y) => y.q === x.q))!;
      out.push({ part: 'A2', kind: 'open', p: left, q: o.q, sol: o.sol });
    }

    // A3: acht Buchungssaetze
    const bsPool: ExamItem[] = [
      ...ITEMS.filter((i) => ((i.lv >= 1 && i.lv <= 7) || i.ch === 'A8' || i.ch === 'A9') && !i.none && i.S.length && i.H.length && !i.ask).map((i) => bsFromItem('A3', i, 2)),
      ...Object.values(PKD).flatMap((f) =>
        f.A3.filter((o) => o.kind === 'bs').map((o) => ({ part: 'A3', kind: 'bs' as const, p: 2, q: o.q, ctx: f.ctx3, S: o.S!, H: o.H!, note: o.note })),
      ),
    ];
    out.push(...shuffle(bsPool, r).slice(0, 8));

    // A4: zufaellige T-Konten-Aufgabe
    const t = EXAM_TASKS[Math.floor(r() * EXAM_TASKS.length)];
    out.push({ part: 'A4', kind: 'a4', p: 29, q: t.t, task: t.id });
    return out;
  }

  // Probeklausuren im Original: A1–A3 aus den Probeklausur-Daten, A4 = zugehoerige T-Konten-Aufgabe
  if (defId === 'PK1' || defId === 'PK2') {
    const f = PKD[defId === 'PK1' ? 'f1' : 'f2'];
    const task = defId === 'PK1' ? 'T6' : 'T7';
    for (const part of ['A1', 'A2'] as const)
      for (const o of f[part]) out.push({ part, kind: o.kind, p: o.p, q: o.q, gf: o.gf as GF | undefined, sol: o.sol, a: o.a });
    // A3: dieselben Geschaeftsfaelle wie in A4 – mit Schrittnummer fuer Folgefehler
    f.A3.forEach((o, j) => out.push({ part: 'A3', kind: 'bs', p: o.p, q: o.q, ctx: f.ctx3, S: o.S!, H: o.H!, note: o.note, task, step: j }));
    out.push({ part: 'A4', kind: 'a4', p: 29, q: TASK_BY_ID[task].t, task });
    return out;
  }

  // Altklausuren im Original
  const kl = (prefix: string, part: string) =>
    'abcde'.split('').forEach((c) => {
      const it = BYID[`${prefix}${c}`];
      if (it) out.push(bsFromItem(part, it, 6 / 5));
    });
  const gfSteps = (taskId: string, part: string, pts: number) => {
    const t = TASK_BY_ID[taskId];
    const idx = t.steps.map((s, i) => (s.ph === 'gf' ? i : -1)).filter((i) => i >= 0);
    for (const i of idx) {
      const st = t.steps[i];
      out.push({ part, kind: 'bs', p: pts / idx.length, q: st.q, ctx: t.ctx, S: st.S, H: st.H, note: st.n, task: taskId, step: i });
    }
  };
  if (defId === 'AK1' || defId === 'AK2') {
    const m = defId === 'AK1' ? 'KL20M-' : 'KL20S-';
    const task = defId === 'AK1' ? 'T3' : 'T4';
    kl(`${m}1`, 'A1');
    kl(`${m}2`, 'A2');
    gfSteps(task, 'A3', 20);
    out.push({ part: 'A4', kind: 'a4', p: 28, q: TASK_BY_ID[task].t, task });
  } else if (defId === 'AK3') {
    out.push({
      part: 'A2',
      kind: 'afa',
      p: 10,
      q: 'Die Anschaffungskosten einer Maschine (bewegliches Wirtschaftsgut des Anlagevermögens) betragen X €. Die betriebsgewöhnliche Nutzungsdauer ist 10 Jahre. Die Unternehmensleitung will die Ertragsteuern in den Anfangsjahren so weit wie möglich minimieren. Erstellen Sie einen steuerrechtlich zulässigen Abschreibungsplan (§ 7 Abs. 2 und 3 EStG) mit Abschreibungsbetrag und Restwert für jedes Jahr.',
    });
    gfSteps('T5', 'A3', 16);
    out.push({ part: 'A4', kind: 'a4', p: 28, q: TASK_BY_ID.T5.t, task: 'T5' });
  }
  return out;
}

// ---------- Antworten ----------

export interface SlotAns {
  k: string | null;
  text: string;
  amt: string;
}

export type Answer =
  | { kind: 'gfc'; v: GF | null }
  | { kind: 'open'; text: string; self?: 0 | 1 | 2 }
  | { kind: 'num'; v: string }
  | { kind: 'bs'; S: SlotAns[]; H: SlotAns[]; none?: boolean }
  | { kind: 'afa'; X: string; rows: [string, string][] }
  | { kind: 'a4'; entries: { k: string; side: Side; amt: string; /** Gegenkonto (wird nicht bewertet) */ l?: string }[] };

export const isAnswered = (a: Answer | undefined): boolean => {
  if (!a) return false;
  switch (a.kind) {
    case 'gfc':
      return !!a.v;
    case 'open':
      return !!a.text.trim();
    case 'num':
      return !!a.v.trim();
    case 'bs':
      return !!a.none || [...a.S, ...a.H].some((s) => s.k && s.amt.trim());
    case 'afa':
      return a.rows.some((r) => r[0].trim() || r[1].trim());
    case 'a4':
      return a.entries.some((e) => e.amt.trim());
  }
};

// ---------- Bewertung ----------

const r05 = (x: number) => Math.round(x * 2) / 2;
const rowsOf = (l: SlotAns[]): Row[] => l.filter((s) => s.k && !Number.isNaN(parseNum(s.amt))).map((s) => [s.k!, parseNum(s.amt)]);

export interface Graded {
  pts: number;
  ok: boolean;
  /** offene Frage noch nicht selbst bewertet */
  pending?: boolean;
  /** A4: Treffer / Soll-Eintraege / falsche Eintraege */
  a4?: { m: number; n: number; extra: number; missing: { k: string; side: Side; v: number; sbk?: boolean }[]; wrong: { k: string; side: Side; v: number }[]; ff: number };
}

const asItem = (x: ExamItem): Item => ({ id: 'exam', ch: 'X', src: '', q: x.q, S: x.S ?? [], H: x.H ?? [], lv: 0, none: x.none ? 1 : undefined });

/** Soll-Eintraege einer A4-Aufgabe: Anfangsbestaende, alle Buchungen, Schlussbestaende. */
export function a4Solution(taskId: string): { k: string; side: Side; v: number; sbk?: boolean; step?: number }[] {
  const t = TASK_BY_ID[taskId];
  const L: { k: string; side: Side; v: number; sbk?: boolean; step?: number }[] = [];
  for (const a of t.acc) if (a.s && !a.pre) L.push({ k: a.k, side: a.s, v: a.v, step: -1 });
  t.steps.forEach((st, i) => {
    for (const [k, v] of st.S) L.push({ k, side: 'S', v, step: i });
    for (const [k, v] of st.H) L.push({ k, side: 'H', v, step: i });
  });
  for (const x of t.sb) L.push({ k: x.k, side: sbSide(x.k), v: x.v, sbk: true });
  return L;
}

export function gradeItem(x: ExamItem, a: Answer | undefined, all: ExamItem[], answers: Record<number, Answer>): Graded {
  if (x.kind === 'gfc') {
    const ok = a?.kind === 'gfc' && a.v === x.gf;
    return { pts: ok ? x.p : 0, ok };
  }
  if (x.kind === 'num') {
    const ok = a?.kind === 'num' && near(parseNum(a.v), x.a!);
    return { pts: ok ? x.p : 0, ok };
  }
  if (x.kind === 'open') {
    const self = a?.kind === 'open' ? a.self : undefined;
    // nicht beantwortet: 0 Punkte, nichts zu bewerten
    if (!a || a.kind !== 'open' || !a.text.trim()) return { pts: 0, ok: false };
    return { pts: self != null ? r05((x.p * self) / 2) : 0, ok: self === 2, pending: self == null };
  }
  if (x.kind === 'bs') {
    if (!a || a.kind !== 'bs') return { pts: 0, ok: false };
    if (x.none) return a.none ? { pts: x.p, ok: true } : { pts: 0, ok: false };
    if (a.none) return { pts: 0, ok: false };
    const S = rowsOf(a.S);
    const H = rowsOf(a.H);
    const it = asItem(x);
    if (checkBooking(it, S, H).ok) return { pts: x.p, ok: true };
    const R = analyze(it, S, H);
    const g = R.filter((r) => r.st === 'ok' && !r.extra).length;
    const ex = R.filter((r) => r.extra).length;
    const n = x.S!.length + x.H!.length;
    return { pts: Math.max(0, r05((x.p * (g - 0.5 * ex)) / n)), ok: false };
  }
  if (x.kind === 'afa') {
    if (!a || a.kind !== 'afa') return { pts: 0, ok: false };
    const X = parseNum(a.X);
    if (Number.isNaN(X) || X <= 0) return { pts: 0, ok: false };
    const P = afaPlan(X);
    let g = 0;
    P.forEach((r, i) => {
      const u = a.rows[i] ?? ['', ''];
      if (Math.abs(parseNum(u[0]) - r.a) <= 1) g++;
      if (Math.abs(parseNum(u[1]) - r.rw) <= 1) g++;
    });
    return { pts: r05((x.p * g) / 20), ok: g === 20 };
  }
  // A4: Eintraege in den T-Konten mit der Loesung vergleichen
  let sol = a4Solution(x.task!);
  const U0 = (a?.kind === 'a4' ? a.entries : []).map((e) => ({ k: e.k, side: e.side, v: parseNum(e.amt) })).filter((e) => !Number.isNaN(e.v));
  // Folgefehler: falscher (aber ausgeglichener) Buchungssatz aus A3 richtig uebertragen -> zaehlt als richtig
  let ff = 0;
  all.forEach((y, j) => {
    if (y.kind !== 'bs' || y.task !== x.task || y.step == null) return;
    const ya = answers[j];
    if (!ya || ya.kind !== 'bs' || ya.none) return;
    const S = rowsOf(ya.S);
    const H = rowsOf(ya.H);
    if (!S.length || !H.length) return;
    if (checkBooking(asItem(y), S, H).ok) return;
    const sumS = S.reduce((s, r) => s + r[1], 0);
    const sumH = H.reduce((s, r) => s + r[1], 0);
    if (!near(sumS, sumH)) return;
    const own = [...S.map(([k, v]) => ({ k, side: 'S' as Side, v })), ...H.map(([k, v]) => ({ k, side: 'H' as Side, v }))];
    const pool = U0.map((u) => ({ ...u, u: false }));
    const has = own.every((e) => {
      const u = pool.find((p) => !p.u && p.k === e.k && p.side === e.side && near(p.v, e.v));
      if (u) u.u = true;
      return !!u;
    });
    if (!has) return;
    sol = sol.filter((e) => e.step !== y.step).concat(own.map((e) => ({ ...e, step: y.step })));
    ff++;
  });
  const U = U0.map((u) => ({ ...u, used: false }));
  const missing: { k: string; side: Side; v: number; sbk?: boolean }[] = [];
  let m = 0;
  for (const e of sol) {
    const u = U.find((y) => !y.used && y.k === e.k && y.side === e.side && near(y.v, e.v));
    if (u) {
      u.used = true;
      m++;
    } else missing.push(e);
  }
  const wrong = U.filter((u) => !u.used).map(({ k, side, v }) => ({ k, side, v }));
  return {
    pts: Math.max(0, r05((x.p * (m - 0.5 * wrong.length)) / sol.length)),
    ok: m === sol.length && !wrong.length,
    a4: { m, n: sol.length, extra: wrong.length, missing, wrong, ff },
  };
}

export interface ExamScore {
  pts: number;
  max: number;
  grade: Grade;
  parts: Record<string, [number, number]>;
  items: Graded[];
  /** noch nicht selbst bewertete offene Fragen */
  pending: number;
}

export function scoreExam(defId: string, items: ExamItem[], answers: Record<number, Answer>): ExamScore {
  const def = EXAM_BY_ID[defId];
  const graded = items.map((x, i) => gradeItem(x, answers[i], items, answers));
  const parts: Record<string, [number, number]> = {};
  for (const p of def.parts) parts[p.k] = [0, p.p];
  items.forEach((x, i) => (parts[x.part][0] += graded[i].pts));
  for (const k of Object.keys(parts)) parts[k][0] = r05(Math.min(parts[k][0], parts[k][1]));
  const pts = Object.values(parts).reduce((s, [v]) => s + v, 0);
  const max = examMax(def);
  return { pts, max, grade: dhbwGrade(pts, max), parts, items: graded, pending: graded.filter((g) => g.pending).length };
}
