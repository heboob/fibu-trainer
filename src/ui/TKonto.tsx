import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { SIDE } from '../domain/accounts';
import { checkBooking, hintLines, type BookingResult, type HintLine } from '../domain/booking';
import { ACC, nm } from '../domain/content';
import { eur, near, parseNum } from '../domain/format';
import {
  PHASE_NAME,
  TASK_BY_ID,
  accName,
  accountOrder,
  accountsAt,
  ebItem,
  isGivenStep,
  phases,
  postLabel,
  sbSide,
  stepItem,
  sum,
  type A4Task,
  type TAccount,
  type TEntry,
} from '../domain/tkonto';
import { THOUGHT_LABEL, thinkClosing, thinkOpening, thinkStep, type Thought } from '../domain/think';
import type { Row, Side } from '../domain/types';
import {
  a4Advance,
  a4First,
  a4Init,
  a4Reset,
  a4SetEB,
  a4SetSB,
  completeLesson,
  updateSettings,
  useProgress,
  type A4State,
  type TView,
} from '../store/progress';
import { Btn, CheckList, Footer, Html, Modal, Note, ProgressBar, ResultBox, Reveal, SolutionTable, TaskText } from './common';
import { formatAmount } from './exercises/BookingEditor';
import { IconPlay, IconPlus, IconX } from './icons';

const emptyState = (): A4State => ({ pos: 0, ok: [], bad: [], t: 0 });

/** Kurzer Kontoname fuer die kompakten T-Konten ("Verbindlichkeiten aLL" statt Langform). */
const shortName = (k: string) => ACC[k]?.name ?? accName(k);

/** Buchungssatz in einer Zeile: "6000 20.000 · 2600 3.800 an 4400 23.800" */
const bookingLine = (S: Row[], H: Row[]) =>
  `${S.map(([k, v]) => `${k} ${eur(v)}`).join(' · ')}  an  ${H.map(([k, v]) => `${k} ${eur(v)}`).join(' · ')}`;

type Mark = 'ok' | 'warn' | 'bad';

/** Umschalter Tabelle (Klausur) / T-Konten (Folie). */
export function ViewSwitch({ value }: { value: TView }) {
  return (
    <div className="seg" role="radiogroup" aria-label="Darstellung der Konten">
      {(
        [
          ['table', 'Tabelle'],
          ['tkonto', 'T-Konten'],
        ] as const
      ).map(([v, l]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} className={value === v ? 'is-on' : ''} onClick={() => updateSettings({ tview: v })}>
          {l}
        </button>
      ))}
    </div>
  );
}

interface SbMode {
  vals: Record<string, string>;
  set: (k: string, v: string) => void;
  /** nach dem Pruefen: richtig/falsch je Konto */
  res: Record<string, boolean> | null;
  /** beim Vormachen gesperrt */
  lock?: boolean;
}

/** Eigener Eintrag in einem Konto (noch nicht geprueft). */
export interface PostEntry {
  id: number;
  k: string;
  side: Side;
  amt: string;
  label: string;
}

/** Selbst in die Konten eintragen: "+" an jeder Kontoseite. */
export interface PostMode {
  entries: PostEntry[];
  add: (k: string, side: Side) => void;
  set: (id: number, amt: string) => void;
  remove: (id: number) => void;
  marks: Record<number, Mark>;
  focusId: number | null;
  /** beim Vormachen: Eintraege nur anzeigen, nichts bearbeiten */
  readonly?: boolean;
}

interface ViewProps {
  task: A4Task;
  upto: number;
  /** Anfangsbestaende schon eingetragen? */
  withAB: boolean;
  /** neu gebuchter Schritt (hervorheben) */
  hl: number | null;
  /** Schlussbestaende eingeben */
  sb?: SbMode;
  /** Schlussbestaende der Loesung zeigen */
  showSB?: boolean;
  /** selbst eintragen */
  post?: PostMode;
}

type Cell =
  | { kind: 'entry'; e: TEntry }
  | { kind: 'sbIn'; k: string }
  | { kind: 'sbSol'; v: number }
  | { kind: 'sum'; v: number }
  | { kind: 'post'; e: PostEntry }
  | { kind: 'add'; k: string; side: Side };

function cellsOf(a: TAccount, side: Side, p: ViewProps, sbv: Record<string, number>): Cell[] {
  const cells: Cell[] = a[side].map((e) => ({ kind: 'entry', e }));
  if (p.post) for (const e of p.post.entries) if (e.k === a.k && e.side === side) cells.push({ kind: 'post', e });
  const hasSb = sbv[a.k] != null && sbSide(a.k) === side;
  if (hasSb && p.sb) cells.push({ kind: 'sbIn', k: a.k });
  // Loesung zeigen: am Ende immer, beim Pruefen nur dort, wo der eigene Wert falsch war
  if (hasSb && (p.showSB || p.sb?.res?.[a.k] === false)) cells.push({ kind: 'sbSol', v: sbv[a.k] });
  if (p.post && !p.post.readonly) cells.push({ kind: 'add', k: a.k, side });
  return cells;
}

/** Ist das Konto abgeschlossen (Summen gleich)? Dann Summenzeile zeigen. */
function closedSum(a: TAccount, p: ViewProps, sbv: Record<string, number>): number | null {
  const extra = p.showSB && sbv[a.k] != null ? sbv[a.k] : 0;
  const s = sum(a.S) + (sbSide(a.k) === 'S' ? extra : 0);
  const h = sum(a.H) + (sbSide(a.k) === 'H' ? extra : 0);
  const moved = a.S.some((e) => e.step >= 0) || a.H.some((e) => e.step >= 0) || extra > 0;
  return moved && s > 0 && near(s, h) ? s : null;
}

function CellView({ c, hl, sb, post }: { c: Cell; hl: number | null; sb?: SbMode; post?: PostMode }) {
  if (c.kind === 'entry')
    return (
      <span className={`te${c.e.step === hl ? ' is-new' : ''}${c.e.step < 0 ? ' is-ab' : ''}`}>
        <span className="te-l">{c.e.label}</span>
        <span className="te-v">{eur(c.e.v)}</span>
      </span>
    );
  if (c.kind === 'sbSol')
    return (
      <span className="te is-sb">
        <span className="te-l">SBK</span>
        <span className="te-v">{eur(c.v)}</span>
      </span>
    );
  if (c.kind === 'sum')
    return (
      <span className="te is-sum">
        <span className="te-l">Summe</span>
        <span className="te-v">{eur(c.v)}</span>
      </span>
    );
  if (c.kind === 'add')
    return (
      <button type="button" className="te-add" onClick={() => post!.add(c.k, c.side)} aria-label={`Eintrag ${SIDE[c.side]} ${c.k} ${accName(c.k)}`}>
        <IconPlus size={15} />
      </button>
    );
  if (c.kind === 'post' && post!.readonly)
    return (
      <span className="te te-post is-live">
        {c.e.label && <span className="te-l">{c.e.label}</span>}
        <span className="te-v">{c.e.amt}</span>
      </span>
    );
  if (c.kind === 'post') {
    const m = post!.marks[c.e.id];
    const v = parseNum(c.e.amt);
    return (
      <span className={`te te-in te-post${m ? ` m-${m}` : ''}`}>
        {c.e.label && <span className="te-l">{c.e.label}</span>}
        <input
          inputMode="decimal"
          autoComplete="off"
          placeholder="Betrag"
          value={c.e.amt}
          autoFocus={c.e.id === post!.focusId}
          onChange={(e) => post!.set(c.e.id, formatAmount(e.target.value))}
          onBlur={() => {
            if (!Number.isNaN(v) && c.e.amt.trim()) post!.set(c.e.id, eur(v));
          }}
          aria-label={`Betrag ${SIDE[c.e.side]} ${c.e.k} ${accName(c.e.k)}`}
        />
        <button type="button" className="te-x" onClick={() => post!.remove(c.e.id)} aria-label="Eintrag entfernen">
          <IconX size={13} />
        </button>
      </span>
    );
  }
  const r = sb!.res?.[c.k];
  return (
    <label className={`te te-in${r === true ? ' m-ok' : r === false ? ' m-bad' : ''}`}>
      <span className="te-l">SBK</span>
      <input
        inputMode="decimal"
        autoComplete="off"
        placeholder="Saldo"
        value={sb!.vals[c.k] ?? ''}
        disabled={!!sb!.res || sb!.lock}
        onChange={(e) => sb!.set(c.k, formatAmount(e.target.value))}
        onBlur={(e) => {
          const v = parseNum(e.target.value);
          if (!Number.isNaN(v)) sb!.set(c.k, eur(v));
        }}
        aria-label={`Schlussbestand ${c.k} ${accName(c.k)}`}
      />
    </label>
  );
}

/**
 * Konten als Tabelle wie in der Klausur (Soll | Haben). Jedes Konto hat eine eigene
 * Kopfzeile, darunter zwei gleich breite Spalten – gut lesbar auch am Handy.
 */
function TableView(p: ViewProps) {
  const A = useMemo(() => accountsAt(p.task, p.upto, p.withAB), [p.task, p.upto, p.withAB]);
  const sbv = useMemo(() => Object.fromEntries(p.task.sb.map((x) => [x.k, x.v])), [p.task]);
  return (
    <table className="ktab">
      <thead>
        <tr>
          <th>Soll (€)</th>
          <th>Haben (€)</th>
        </tr>
      </thead>
      {accountOrder(p.task).map((k) => {
        const a = A[k] ?? { k, S: [], H: [] };
        const S = cellsOf(a, 'S', p, sbv);
        const H = cellsOf(a, 'H', p, sbv);
        const total = closedSum(a, p, sbv);
        const n = Math.max(S.length, H.length, 1);
        return (
          <tbody key={k} data-acc={k} className={a.S.concat(a.H).some((e) => e.step === p.hl) ? 'has-new' : ''}>
            <tr className="ktab-acc">
              <th colSpan={2} scope="rowgroup">
                <b>{k}</b> {accName(k)}
              </th>
            </tr>
            {Array.from({ length: n }, (_, i) => (
              <tr key={i}>
                <td>{S[i] && <CellView c={S[i]} hl={p.hl} sb={p.sb} post={p.post} />}</td>
                <td>{H[i] && <CellView c={H[i]} hl={p.hl} sb={p.sb} post={p.post} />}</td>
              </tr>
            ))}
            {total != null && (
              <tr className="ktab-sum">
                <td>
                  <CellView c={{ kind: 'sum', v: total }} hl={null} />
                </td>
                <td>
                  <CellView c={{ kind: 'sum', v: total }} hl={null} />
                </td>
              </tr>
            )}
          </tbody>
        );
      })}
    </table>
  );
}

/** Konten als T-Konten wie auf den Folien. */
function TGridView(p: ViewProps) {
  const A = useMemo(() => accountsAt(p.task, p.upto, p.withAB), [p.task, p.upto, p.withAB]);
  const sbv = useMemo(() => Object.fromEntries(p.task.sb.map((x) => [x.k, x.v])), [p.task]);
  return (
    <div className="tgrid">
      {accountOrder(p.task).map((k) => {
        const a = A[k] ?? { k, S: [], H: [] };
        const S = cellsOf(a, 'S', p, sbv);
        const H = cellsOf(a, 'H', p, sbv);
        const total = closedSum(a, p, sbv);
        const isNew = a.S.concat(a.H).some((e) => e.step === p.hl);
        return (
          <section key={k} data-acc={k} className={`tk${k === '8020' ? ' tk-wide' : ''}${isNew ? ' has-new' : ''}`} aria-label={`${k} ${accName(k)}`}>
            <header className="tk-h" title={`${k} ${accName(k)}`}>
              <span>S</span>
              <span className="tk-n">
                <b>{k}</b> {shortName(k)}
              </span>
              <span>H</span>
            </header>
            <div className="tk-b">
              {(['S', 'H'] as const).map((side) => (
                <div key={side} className="tk-c">
                  {(side === 'S' ? S : H).map((c, i) => (
                    <CellView key={c.kind === 'post' ? `p${c.e.id}` : i} c={c} hl={p.hl} sb={p.sb} post={p.post} />
                  ))}
                  {total != null && <CellView c={{ kind: 'sum', v: total }} hl={null} />}
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export function AccountsView(p: ViewProps & { view: TView }) {
  return p.view === 'table' ? <TableView {...p} /> : <TGridView {...p} />;
}

/** Anfangsbestaende wie in der Klausur-Tabelle (zum Uebertragen). */
export function OpeningTable({ task }: { task: A4Task }) {
  return (
    <table className="ktab ktab-eb">
      <thead>
        <tr>
          <th>Konto</th>
          <th>Soll (€)</th>
          <th>Haben (€)</th>
        </tr>
      </thead>
      <tbody>
        {task.acc
          .filter((a) => a.s)
          .map((a) => (
            <tr key={a.k}>
              <th scope="row" className="ktab-k">
                <b>{a.k}</b> {accName(a.k)}
              </th>
              <td className="ktab-v">{a.s === 'S' ? eur(a.v) : ''}</td>
              <td className="ktab-v">{a.s === 'H' ? eur(a.v) : ''}</td>
            </tr>
          ))}
      </tbody>
    </table>
  );
}

type Final = { res: BookingResult | null; ok: boolean; firstOk: boolean; skip: boolean; watched?: boolean };

/** Zuschauen: Gedanken nacheinander, mit Eintraegen in die Konten. */
interface Watch {
  th: Thought[];
  shown: number;
  done: boolean;
}

const reduceMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Live-Loesung: Gedankengang Schritt fuer Schritt, der aktuelle wird gerade "gedacht". */
function ThinkPanel({ w, onAll }: { w: Watch; onAll: () => void }) {
  const running = !w.done && w.shown < w.th.length;
  return (
    <section className="think" aria-label="Lösungsweg zum Zuschauen">
      <div className="think-h">
        <span className="think-badge">
          <IconPlay size={14} /> {w.done ? 'Lösungsweg' : 'Live-Lösung'}
        </span>
        {!w.done && (
          <button type="button" className="think-all" onClick={onAll}>
            Alles sofort zeigen
          </button>
        )}
      </div>
      <ol className="think-list" aria-live="polite">
        {w.th.slice(0, w.shown).map((x, i) => (
          <li key={i} className={`th th-${x.kind}${!w.done && i === w.shown - 1 ? ' is-new' : ''}`}>
            <span className="th-l">{THOUGHT_LABEL[x.kind]}</span>
            <span className="th-t">{x.t}</span>
          </li>
        ))}
        {running && (
          <li className="th th-typing" aria-label="denkt nach">
            <span />
            <span />
            <span />
          </li>
        )}
      </ol>
    </section>
  );
}

/** Arbeitsbereich einer T-Konten-Aufgabe (Klausur A4): alles selbst in die Konten eintragen. */
export function TKontoScreen({ taskId, onClose }: { taskId: string; onClose: () => void }) {
  const p = useProgress();
  const task = TASK_BY_ID[taskId];
  const st = p.a4[taskId] ?? emptyState();
  const N = task.steps.length;
  const seed = st.g ?? 1;
  const ebDone = !!st.eb || st.pos > 0 || !!st.sb;

  const [pending, setPending] = useState<PostEntry[]>([]);
  const [focusId, setFocusId] = useState<number | null>(null);
  const nextId = useRef(1);
  const [tries, setTries] = useState(0);
  const [warn, setWarn] = useState<string | null>(null);
  const [hint, setHint] = useState<{ msg: string; lines: HintLine[] } | null>(null);
  const [marks, setMarks] = useState<Record<number, Mark>>({});
  const [final, setFinal] = useState<Final | null>(null);
  const [sbVals, setSbVals] = useState<Record<string, string>>({});
  const [sbRes, setSbRes] = useState<Record<string, boolean> | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [watch, setWatch] = useState<Watch | null>(null);
  const [autoWatch, setAutoWatch] = useState(false);
  const [sbWatched, setSbWatched] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const accRef = useRef<HTMLElement>(null);

  // Mischung (vorgegeben / selbst buchen) fuer diesen Durchlauf festlegen
  useLayoutEffect(() => {
    a4Init(taskId);
  }, [taskId]);

  const phase: 'eb' | 'steps' | 'sb' | 'done' = !ebDone ? 'eb' : st.pos < N ? 'steps' : st.sb && !sbRes ? 'done' : 'sb';
  const item = phase === 'eb' ? ebItem(task) : phase === 'steps' ? stepItem(task, st.pos) : null;
  const given = phase === 'eb' || (phase === 'steps' && isGivenStep(task, st.pos, seed));
  const label = phase === 'eb' ? 'AB' : phase === 'steps' ? postLabel(task, st.pos) : '';
  const withAB = ebDone || (phase === 'eb' && !!final);
  const posted = phase === 'steps' ? st.pos + (final ? 1 : 0) : phase === 'eb' ? 0 : N;
  const hl = final ? (phase === 'eb' ? -1 : st.pos) : null;
  const view = p.settings.tview;

  // Zurueck-Taste schliesst den Arbeitsbereich (Fortschritt ist gespeichert).
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!history.state?.a4) history.pushState({ a4: taskId }, '');
    const onPop = () => closeRef.current();
    window.addEventListener('popstate', onPop);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('popstate', onPop);
      document.body.style.overflow = prev;
    };
  }, [taskId]);

  useLayoutEffect(() => {
    ref.current?.scrollTo({ top: 0, behavior: 'instant' });
  }, [st.pos, phase]);

  const close = () => {
    if (history.state?.a4) history.back();
    else onClose();
  };

  const resetStep = () => {
    setWatch(null);
    setPending([]);
    setTries(0);
    setWarn(null);
    setHint(null);
    setMarks({});
    setFinal(null);
  };

  const watching = !!watch && !watch.done;
  const post: PostMode | undefined =
    item && !final
      ? {
          entries: pending,
          focusId: watching ? null : focusId,
          marks,
          readonly: watching,
          add: (k, side) => {
            const id = nextId.current++;
            setPending((x) => [...x, { id, k, side, amt: '', label }]);
            setFocusId(id);
            setMarks({});
            setWarn(null);
          },
          set: (id, amt) => setPending((x) => x.map((e) => (e.id === id ? { ...e, amt } : e))),
          remove: (id) => {
            setPending((x) => x.filter((e) => e.id !== id));
            setMarks({});
          },
        }
      : undefined;

  const finish = (res: BookingResult | null, ok: boolean, skip = false) => {
    setFinal({ res, ok, firstOk: ok && tries === 0, skip });
    setHint(null);
    setWarn(null);
    setPending([]);
    setMarks({});
    if (!ok) navigator.vibrate?.(40);
  };

  const check = () => {
    if (!item || final) return;
    if (!pending.length) return setWarn('Trag die Buchung in die Konten ein: Tippe beim richtigen Konto in der Soll- oder Haben-Spalte auf „+“.');
    if (pending.some((e) => Number.isNaN(parseNum(e.amt)))) return setWarn('Jeder Eintrag braucht einen Betrag.');
    const sE = pending.filter((e) => e.side === 'S');
    const hE = pending.filter((e) => e.side === 'H');
    const toRows = (l: PostEntry[]): Row[] => l.map((e) => [e.k, parseNum(e.amt)]);
    const res = checkBooking(item, toRows(sE), toRows(hE));
    if (tries === 0 && phase === 'steps') a4First(taskId, st.pos, res.ok, res.ok ? undefined : res.cat);
    if (!res.ok && tries === 0) {
      setTries(1);
      const lines = hintLines(item, res.rows);
      setHint({ msg: phase === 'eb' ? 'Noch nicht alle Anfangsbestände stimmen – vergleich deine Einträge mit der Liste.' : res.msg, lines });
      const m: Record<number, Mark> = {};
      for (const l of lines) {
        if (!l.ui) continue;
        const e = (l.ui.side === 'S' ? sE : hE)[l.ui.i];
        if (e) m[e.id] = l.st === 'ok' ? 'ok' : l.st === 'bad' ? 'bad' : 'warn';
      }
      setMarks(m);
      navigator.vibrate?.(40);
      return;
    }
    finish(res, res.ok);
  };

  const skip = () => {
    if (tries === 0 && phase === 'steps') a4First(taskId, st.pos, false, 'Lösung angesehen');
    finish(null, false, true);
  };

  const next = () => {
    const firstOk = !!final?.firstOk;
    resetStep();
    if (phase === 'eb') {
      a4SetEB(taskId);
      completeLesson(null, firstOk ? 1 : 0.5, 10);
      return;
    }
    const i = st.pos;
    a4Advance(taskId, i + 1);
    // Phase fertig? Dann gibt es XP (Genauigkeit dieser Phase).
    const ph = task.steps[i].ph;
    if (i + 1 >= N || task.steps[i + 1].ph !== ph) {
      const idx = phases(task).find((x) => x.ph === ph)!.idx;
      const s = p.a4[taskId] ?? st;
      completeLesson(null, idx.filter((j) => s.ok.includes(j)).length / idx.length, 10);
    }
  };

  const checkSB = (mode: 'check' | 'skip' | 'watch' = 'check') => {
    const res: Record<string, boolean> = {};
    let ok = 0;
    for (const { k, v } of task.sb) {
      const u = parseNum(sbVals[k] ?? '');
      res[k] = mode === 'watch' || (mode === 'check' && near(u, v));
      if (mode === 'check' && res[k]) ok++;
    }
    if (mode === 'watch') setSbVals(Object.fromEntries(task.sb.map((x) => [x.k, eur(x.v)])));
    setSbWatched(mode === 'watch');
    setSbRes(res);
    a4SetSB(taskId, [ok, task.sb.length]);
    completeLesson(null, ok / task.sb.length, 10);
  };

  // ---------- Zuschauen ----------

  /** Konto in der naechsten scrollbaren Flaeche ins Bild holen (Handy: ganze Seite, PC: Kontenspalte). */
  const scrollToAcc = (k: string) => {
    const el = ref.current?.querySelector<HTMLElement>(`[data-acc="${k}"]`);
    if (!el) return;
    let sc: HTMLElement | null = el.parentElement;
    while (sc && !(sc.scrollHeight > sc.clientHeight + 4 && /(auto|scroll)/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement;
    if (!sc) return;
    const r = el.getBoundingClientRect();
    const box = sc.getBoundingClientRect();
    const target = box.top + box.height * (sc === ref.current ? 0.42 : 0.3);
    sc.scrollBy({ top: r.top - target, behavior: reduceMotion() ? 'auto' : 'smooth' });
  };

  const applyThought = (x: Thought, scroll = true) => {
    if (!x.k || !x.side || x.v == null) return;
    const { k, side, v } = x;
    if (phase === 'sb') setSbVals((o) => ({ ...o, [k]: eur(v) }));
    else {
      const id = nextId.current++;
      setPending((l) => [...l, { id, k, side, amt: eur(v), label }]);
    }
    if (scroll) requestAnimationFrame(() => scrollToAcc(k));
  };

  const startWatch = () => {
    if (watching) return;
    const th = phase === 'eb' ? thinkOpening(task) : phase === 'steps' && item ? thinkStep(task, st.pos, given, item.q) : phase === 'sb' ? thinkClosing(task) : null;
    if (!th) return;
    if (tries === 0 && phase === 'steps') a4First(taskId, st.pos, false, 'Lösung angesehen');
    setPending([]);
    setMarks({});
    setHint(null);
    setWarn(null);
    if (phase === 'sb') {
      setSbVals({});
      setSbRes(null);
    }
    setWatch({ th, shown: 0, done: false });
    // Lösungsweg ins Bild holen (am Handy liegt er unter der Aufgabe)
    requestAnimationFrame(() => ref.current?.querySelector('.think')?.scrollIntoView({ block: 'start', behavior: reduceMotion() ? 'auto' : 'smooth' }));
  };

  const endWatch = () => {
    setWatch((w) => w && { ...w, shown: w.th.length, done: true });
    if (phase === 'sb') checkSB('watch');
    else {
      setFinal({ res: null, ok: false, firstOk: false, skip: true, watched: true });
      setPending([]);
      setMarks({});
    }
  };

  /** Rest ohne Animation zeigen. */
  const showAll = () => {
    if (!watch || watch.done) return;
    watch.th.slice(watch.shown).forEach((x) => applyThought(x, false));
    endWatch();
  };

  const stopWatch = () => {
    setWatch(null);
    setPending([]);
    if (phase === 'sb') setSbVals({});
  };

  // Abspielen: naechster Gedanke nach einer Lesepause, die zur Laenge des vorigen passt
  useEffect(() => {
    if (!watch || watch.done) return;
    if (watch.shown >= watch.th.length) {
      const id = setTimeout(endWatch, reduceMotion() ? 0 : 1000);
      return () => clearTimeout(id);
    }
    const prev = watch.th[watch.shown - 1];
    const delay = reduceMotion() ? 0 : !prev ? 400 : Math.min(3600, 700 + prev.t.length * 24);
    const id = setTimeout(() => {
      applyThought(watch.th[watch.shown]);
      setWatch((w) => w && { ...w, shown: w.shown + 1 });
    }, delay);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watch]);

  // "Naechsten Schritt auch zeigen": nach dem Weiterschalten automatisch starten
  useEffect(() => {
    if (!autoWatch || final || watch) return;
    if (phase === 'eb' || phase === 'steps' || phase === 'sb') {
      setAutoWatch(false);
      startWatch();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoWatch, phase, st.pos, final, watch]);

  const restart = () => {
    a4Reset(taskId);
    resetStep();
    setSbVals({});
    setSbRes(null);
    setSbWatched(false);
    setConfirmReset(false);
  };

  const phs = phases(task);
  const sbMode: SbMode | undefined = phase === 'sb' ? { vals: sbVals, set: (k, v) => setSbVals((x) => ({ ...x, [k]: v })), res: sbRes, lock: watching } : undefined;
  const sbOk = sbRes ? Object.values(sbRes).filter(Boolean).length : 0;
  const stepCount = N + 2;
  const doneCount = (ebDone ? 1 : 0) + posted + (st.sb ? 1 : 0) + (phase === 'eb' && final ? 1 : 0);

  return (
    <div className="lesson a4" ref={ref}>
      <header className="lesson-top a4-top">
        <button type="button" className="icon-btn" onClick={close} aria-label="Schließen (Fortschritt bleibt gespeichert)">
          <IconX />
        </button>
        <ProgressBar value={doneCount / stepCount} label="Fortschritt der Aufgabe" />
      </header>

      <main className="lesson-body a4-body">
        <div className="a4-head">
          <div className="ex-head">T-Konten und Abschluss</div>
          <h1 className="a4-title">{task.t}</h1>
          <div className="a4-phases">
            <span className={`a4-ph${ebDone ? ' is-done' : ' is-cur'}`}>Anfangsbestände</span>
            {phs.map(({ ph, idx }) => {
              const done = idx.filter((i) => i < posted).length;
              const cur = phase === 'steps' && idx.includes(st.pos);
              return (
                <span key={ph} className={`a4-ph${done === idx.length ? ' is-done' : cur ? ' is-cur' : ''}`}>
                  {PHASE_NAME[ph]} {done}/{idx.length}
                </span>
              );
            })}
            <span className={`a4-ph${st.sb ? ' is-done' : phase === 'sb' ? ' is-cur' : ''}`}>{PHASE_NAME.sb}</span>
          </div>
        </div>

        <div className="a4-grid">
          <div className="a4-main">
            <details className="task-ctx a4-task" open={phase === 'eb' && !final && !watch}>
              <summary className="task-l">
                <span>Aufgabe: Geschäftsfälle und Abschlussangaben</span>
              </summary>
              <p>{task.ctx}</p>
              <div className="a4-sub">Geschäftsfälle</div>
              <Html className="a4-gf" html={task.gf} />
              <div className="a4-sub">Abschlussangaben</div>
              <ul className="a4-abl">
                {task.abl.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </details>

            {item && (
              <div className="a4-step">
                <div className="a4-step-row">
                  <span className="a4-step-h">
                    {phase === 'eb' ? 'Schritt 1 · Anfangsbestände' : `Schritt ${st.pos + 2} von ${N + 1} · ${PHASE_NAME[task.steps[st.pos].ph]}`}
                  </span>
                  {phase === 'steps' && <span className={`a4-mode${given ? ' is-given' : ''}`}>{given ? 'Buchungssatz vorgegeben' : 'Selbst buchen'}</span>}
                </div>

                {phase === 'eb' ? (
                  <>
                    <p className="q-text">Übertrag die Anfangsbestände in die Konten – wie in der Klausur.</p>
                    <OpeningTable task={task} />
                  </>
                ) : (
                  <>
                    {item.ctx && (
                      <details className="task-ctx">
                        <summary className="task-l">
                          <span>Abschlussangaben</span>
                        </summary>
                        <TaskText text={item.ctx} />
                      </details>
                    )}
                    <TaskText className="q-text" text={item.q} />
                    {given && (
                      <>
                        <div className="lbl">Buchungssatz</div>
                        <SolutionTable S={item.S} H={item.H} />
                      </>
                    )}
                  </>
                )}

                {watch && <ThinkPanel w={watch} onAll={showAll} />}

                {!final && !watch && (
                  <div className="a4-how">
                    <span>
                      Trag {phase === 'eb' ? 'die Beträge' : 'die Buchung'} selbst ein: beim Konto in der Soll- oder Haben-Spalte auf <b>+</b> tippen, Betrag eingeben.
                    </span>
                    <Btn variant="ghost" small className="a4-jump" onClick={() => accRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
                      Zu den Konten
                    </Btn>
                  </div>
                )}

                {warn && (
                  <div className="fb-block" role="status">
                    <ResultBox tone="warn">
                      <div className="rbox-t">{warn}</div>
                    </ResultBox>
                  </div>
                )}

                {hint && (
                  <Reveal className="fb-block" role="status">
                    <ResultBox tone="bad">
                      <div className="rbox-t">{hint.msg || 'Noch nicht ganz.'}</div>
                    </ResultBox>
                    <CheckList
                      items={hint.lines.map((l) =>
                        l.st === 'miss'
                          ? { st: 'bad', label: 'Fehlt', title: 'Noch ein Eintrag', side: SIDE[l.side], text: l.t }
                          : { st: l.st, title: nm(l.k!), side: SIDE[l.side], text: l.st === 'ok' ? '' : l.t },
                      )}
                    />
                    <p className="fb-x">Korrigier deine Einträge in den Konten und prüf nochmal.</p>
                  </Reveal>
                )}

                {final && (
                  <Reveal className="explain">
                    <ResultBox tone={final.ok ? 'ok' : final.skip ? 'warn' : 'bad'}>
                      <div className="rbox-t">
                        {final.watched
                          ? 'Vorgemacht – so wird gebucht. Die Einträge stehen jetzt blau markiert in den Konten.'
                          : final.ok
                            ? 'Richtig eingetragen – steht jetzt blau markiert in den Konten.'
                            : final.skip
                              ? 'Lösung – so steht es jetzt in den Konten.'
                              : `${final.res?.msg ?? 'Nicht ganz.'} Die richtige Buchung steht jetzt in den Konten.`}
                      </div>
                    </ResultBox>
                    {!final.ok && !final.watched && (
                      <>
                        <div className="lbl">{phase === 'eb' ? 'Anfangsbestände' : 'So wird gebucht'}</div>
                        <SolutionTable S={item.S} H={item.H} />
                      </>
                    )}
                    {item.note && <Note title="Hinweis">{item.note}</Note>}
                  </Reveal>
                )}
              </div>
            )}

            {phase === 'sb' && (
              <div className="a4-step">
                <div className="a4-step-row">
                  <span className="a4-step-h">Letzter Schritt · Schlussbestände</span>
                </div>
                <p className="q-text">Schließ die Bestandskonten ab: Trag in jedes Bestandskonto den Saldo ein, der ins Schlussbilanzkonto (SBK) geht.</p>
                <div className="ask">Saldo = größere Seite minus kleinere Seite. Aktivkonten: Saldo im Haben, Passivkonten: im Soll.</div>
                {watch && <ThinkPanel w={watch} onAll={showAll} />}
                {sbRes && sbWatched && (
                  <div className="rbox rbox-warn">
                    <div className="rbox-t">Vorgemacht – alle Schlussbestände stehen jetzt in den Konten.</div>
                    <p className="rbox-p">Gewinn laut GuV: {eur(task.gew)} €.</p>
                  </div>
                )}
                {sbRes && !sbWatched && (
                  <div className={`rbox rbox-${sbOk === task.sb.length ? 'ok' : 'bad'}`}>
                    <div className="rbox-t">
                      {sbOk} von {task.sb.length} Schlussbeständen stimmen.
                    </div>
                    <p className="rbox-p">
                      {sbOk === task.sb.length
                        ? `Das SBK geht auf. Gewinn laut GuV: ${eur(task.gew)} €.`
                        : 'Rot markierte Werte stimmen nicht – die richtigen stehen jetzt in den Konten (SBK). Prüf, ob alle Abschlussbuchungen im Konto stehen.'}
                    </p>
                  </div>
                )}
              </div>
            )}

            {phase === 'done' && st.sb && (
              <div className="a4-step">
                <div className="a4-step-row">
                  <span className="a4-step-h">Aufgabe abgeschlossen</span>
                </div>
                <div className={`rbox rbox-${st.sb[0] === st.sb[1] && st.bad.length === 0 ? 'ok' : 'warn'}`}>
                  <div className="rbox-t">
                    {st.ok.length} von {N} Buchungen auf Anhieb richtig · {st.sb[0]} von {st.sb[1]} Schlussbeständen
                  </div>
                  <p className="rbox-p">Gewinn laut GuV: {eur(task.gew)} €. Die Lösung mit allen Schlussbeständen siehst du in den Konten.</p>
                </div>
                <div className="a4-actions">
                  <Btn variant="ghost" onClick={() => setConfirmReset(true)}>
                    Von vorn beginnen (neu gemischt)
                  </Btn>
                </div>
              </div>
            )}
          </div>

          <aside className="a4-acc" aria-label="Konten" ref={accRef}>
            {/* Angeheftet: Kopf der Konten + was gerade einzutragen ist (bleibt beim Scrollen sichtbar) */}
            <div className="a4-pin">
              <div className="a4-acc-h">
                <h2>Konten</h2>
                <ViewSwitch value={view} />
              </div>
              {watching && (
                <div className="a4-pin-task a4-pin-live" aria-hidden="true">
                  <span className="a4-pin-l">
                    <IconPlay size={11} /> Live-Lösung · {watch!.shown ? THOUGHT_LABEL[watch!.th[watch!.shown - 1].kind] : 'Lesen'}
                  </span>
                  <span className="a4-pin-q">{watch!.shown ? watch!.th[watch!.shown - 1].t : 'Ich lese die Aufgabe …'}</span>
                </div>
              )}
              {item && !final && !watching && phase === 'steps' && (
                <div className="a4-pin-task">
                  <span className="a4-pin-l">{PHASE_NAME[task.steps[st.pos].ph]}</span>
                  <span className="a4-pin-q">{item.q}</span>
                  {given && <span className="a4-pin-b">{bookingLine(item.S, item.H)}</span>}
                </div>
              )}
              {item && !final && !watching && phase === 'eb' && (
                <div className="a4-pin-task">
                  <span className="a4-pin-l">Anfangsbestände</span>
                  <div className="a4-pin-eb">
                    {task.acc
                      .filter((a) => a.s)
                      .map((a) => (
                        <span key={a.k} className="a4-pin-chip">
                          <b>{a.k}</b> {eur(a.v)} {a.s === 'S' ? 'Soll' : 'Haben'}
                        </span>
                      ))}
                  </div>
                </div>
              )}
              {phase === 'sb' && !sbRes && !watching && (
                <div className="a4-pin-task">
                  <span className="a4-pin-l">Schlussbestände</span>
                  <span className="a4-pin-q">Saldo jedes Bestandskontos ins grün umrandete Feld eintragen.</span>
                </div>
              )}
            </div>
            <AccountsView task={task} upto={posted} withAB={withAB} hl={hl} view={view} sb={sbMode} showSB={phase === 'done'} post={post} />
          </aside>
        </div>

        {phase !== 'done' && (ebDone || st.pos > 0) && (
          <div className="a4-reset">
            <Btn variant="plain" small onClick={() => setConfirmReset(true)}>
              Aufgabe von vorn beginnen
            </Btn>
          </div>
        )}
      </main>

      {item && watching && <Footer status="idle" primary={{ label: 'Alles zeigen', onClick: showAll }} secondary={[{ label: 'Selbst weitermachen', onClick: stopWatch }]} />}
      {item && !watching && (
        <Footer
          status={final ? (final.ok ? (final.firstOk ? 'ok' : 'okTip') : final.skip ? 'skip' : 'bad') : 'idle'}
          title={final ? (final.watched ? 'Vorgemacht' : final.ok ? (final.firstOk ? 'Richtig!' : 'Richtig mit Tipp') : final.skip ? 'Lösung' : 'Nicht ganz') : undefined}
          primary={final ? { label: 'Weiter', onClick: next } : { label: tries ? 'Nochmal prüfen' : 'Prüfen', onClick: check }}
          secondary={
            final
              ? final.watched
                ? [
                    {
                      label: 'Nächsten Schritt zeigen',
                      onClick: () => {
                        setAutoWatch(true);
                        next();
                      },
                    },
                  ]
                : []
              : [
                  { label: 'Zuschauen', onClick: startWatch },
                  { label: 'Lösung', onClick: skip },
                ]
          }
        />
      )}
      {phase === 'sb' && watching && <Footer status="idle" primary={{ label: 'Alles zeigen', onClick: showAll }} secondary={[{ label: 'Selbst weitermachen', onClick: stopWatch }]} />}
      {phase === 'sb' && !watching && (
        <Footer
          status={sbRes ? (sbWatched ? 'skip' : sbOk === task.sb.length ? 'ok' : 'bad') : 'idle'}
          title={sbRes ? (sbWatched ? 'Vorgemacht' : sbOk === task.sb.length ? 'Alles richtig!' : 'Nicht ganz') : undefined}
          sub={sbRes && !sbWatched ? `${sbOk} von ${task.sb.length} Schlussbeständen` : undefined}
          primary={sbRes ? { label: 'Fertig', onClick: () => setSbRes(null) } : { label: 'Prüfen', onClick: () => checkSB() }}
          secondary={
            sbRes
              ? []
              : [
                  { label: 'Zuschauen', onClick: startWatch },
                  { label: 'Lösung', onClick: () => checkSB('skip') },
                ]
          }
        />
      )}
      {phase === 'done' && (
        <footer className="foot foot-idle">
          <div className="foot-in">
            <Btn className="foot-main" onClick={close}>
              Schließen
            </Btn>
          </div>
        </footer>
      )}

      {confirmReset && (
        <Modal onClose={() => setConfirmReset(false)}>
          <h3 className="modal-t">Aufgabe von vorn beginnen?</h3>
          <p className="modal-s">Alle Einträge dieser Aufgabe werden zurückgesetzt, und welche Buchungssätze vorgegeben sind, wird neu gemischt. Deine XP und die anderen Aufgaben bleiben.</p>
          <div className="modal-a">
            <Btn variant="ghost" block onClick={() => setConfirmReset(false)} autoFocus>
              Abbrechen
            </Btn>
            <Btn block onClick={restart}>
              Von vorn beginnen
            </Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}
