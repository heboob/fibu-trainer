import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { SIDE } from '../domain/accounts';
import { checkBooking, hintLines, type BookingResult, type HintLine } from '../domain/booking';
import { ACC, nm } from '../domain/content';
import { eur, near, parseNum } from '../domain/format';
import { countersOf, counterText, labelOk, suggestCounters, type CounterSug } from '../domain/gegenkonto';
import {
  PHASE_NAME,
  TASK_BY_ID,
  accName,
  accountOrder,
  accountsAt,
  ebItem,
  hasEB,
  phases,
  postLabel,
  sbSide,
  stepItem,
  sum,
  taskAccounts,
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
import { BookingEditor, collectRows, emptyRows, formatAmount, type Mark as BMark, type Rows } from './exercises/BookingEditor';
import { IconPlay, IconPlus, IconX } from './icons';

const emptyState = (): A4State => ({ pos: 0, ok: [], bad: [], t: 0 });


/** Buchungssatz in einer Zeile: "6000 20.000 · 2600 3.800 an 4400 23.800" */
const bookingLine = (S: Row[], H: Row[]) =>
  `${S.map(([k, v]) => `${k} ${eur(v)}`).join(' · ')}  an  ${H.map(([k, v]) => `${k} ${eur(v)}`).join(' · ')}`;

type Mark = 'ok' | 'warn' | 'bad';

/** Hinweis zu einem falschen Gegenkonto. */
type LabelHint = { k: string; side: Side; t: string };

const LBL_WARN = 'Jeder Eintrag braucht ein Gegenkonto: Schreib dazu, woher der Betrag kommt oder wohin er geht (Kontonummer oder Name).';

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
  /** nach dem Pruefen: richtig/falsch je Konto (falsch = Loesung daneben zeigen) */
  res: Record<string, boolean> | null;
}

/** Eigener Eintrag in einem Konto (noch nicht geprueft). */
export interface PostEntry {
  id: number;
  k: string;
  side: Side;
  amt: string;
  /** fester Teil der Beschriftung (Nummer des Geschaeftsfalls) */
  label: string;
  /** Gegenkonto, selbst geschrieben ("EBK", "Bank", "SBK" …) */
  lbl: string;
}

/** Selbst in die Konten eintragen: "+" an jeder Kontoseite. */
export interface PostMode {
  entries: PostEntry[];
  add: (k: string, side: Side) => void;
  set: (id: number, amt: string) => void;
  setLbl: (id: number, lbl: string) => void;
  remove: (id: number) => void;
  marks: Record<number, Mark>;
  /** Gegenkonto falsch */
  lmarks?: Record<number, boolean>;
  focusId: number | null;
  /** Eintraege nur anzeigen, nichts bearbeiten (Vormachen, nach dem Pruefen) */
  readonly?: boolean;
  /** beim Vormachen: neue Eintraege kurz aufleuchten lassen */
  live?: boolean;
  /** Konten der Aufgabe (stehen bei den Vorschlaegen fuers Gegenkonto vorn) */
  accounts?: string[];
}

/** Gegenkonto-Feld mit Vorschlaegen beim Tippen, wie beim Buchungssatz ("verbin" -> Verbindlichkeiten aLL). */
function GkInput({ e, post, bad, what }: { e: PostEntry; post: PostMode; bad: boolean; what: string }) {
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const sug = open ? suggestCounters(e.lbl, e.k, post.accounts) : [];
  const toAmt = (el: HTMLElement) => el.closest('.te-edit')?.querySelector<HTMLInputElement>('.te-amt')?.focus();
  const pick = (x: CounterSug, el: HTMLElement) => {
    post.setLbl(e.id, x.fill);
    setOpen(false);
    toAmt(el);
  };
  return (
    <span className="gk-w">
      <input
        className={`te-gk${bad ? ' is-bad' : ''}`}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint="next"
        data-own-enter="1"
        placeholder="Gegenkonto"
        value={e.lbl}
        autoFocus={e.id === post.focusId}
        aria-label={`Gegenkonto ${what}`}
        aria-autocomplete="list"
        aria-expanded={sug.length > 0}
        onChange={(ev) => {
          post.setLbl(e.id, ev.target.value);
          setOpen(true);
          setHi(0);
        }}
        onKeyDown={(ev) => {
          if (sug.length && (ev.key === 'ArrowDown' || ev.key === 'ArrowUp')) {
            ev.preventDefault();
            setHi((h) => (h + (ev.key === 'ArrowDown' ? 1 : -1) + sug.length) % sug.length);
          } else if (ev.key === 'Escape') setOpen(false);
          else if (ev.key === 'Enter' || (ev.key === 'Tab' && !ev.shiftKey && sug.length)) {
            ev.preventDefault();
            if (sug.length) pick(sug[Math.min(hi, sug.length - 1)], ev.currentTarget);
            else toAmt(ev.currentTarget);
          }
        }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
      />
      {sug.length > 0 && (
        <span className={`bk-sug gk-sug${e.side === 'H' ? ' is-r' : ''}`} role="listbox">
          {sug.map((x, i) => (
            <span
              key={x.k}
              role="option"
              aria-selected={i === hi}
              className={i === hi ? 'is-on' : ''}
              onPointerDown={(ev) => {
                ev.preventDefault();
                pick(x, ev.currentTarget);
              }}
            >
              <b>{x.tag}</b> {x.name}
            </span>
          ))}
        </span>
      )}
    </span>
  );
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
  | { kind: 'sbSol'; v: number }
  | { kind: 'sum'; v: number }
  | { kind: 'post'; e: PostEntry }
  | { kind: 'add'; k: string; side: Side };

function cellsOf(a: TAccount, side: Side, p: ViewProps, sbv: Record<string, number>): Cell[] {
  const cells: Cell[] = a[side].map((e) => ({ kind: 'entry', e }));
  if (p.post) for (const e of p.post.entries) if (e.k === a.k && e.side === side) cells.push({ kind: 'post', e });
  const hasSb = sbv[a.k] != null && sbSide(a.k) === side;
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

function CellView({ c, hl, post }: { c: Cell; hl: number | null; post?: PostMode }) {
  if (c.kind === 'entry')
    return (
      <span className={`te${c.e.step === hl ? ' is-new' : ''}${c.e.step < 0 ? ' is-ab' : ''}`}>
        <span className="te-l" title={c.e.label}>
          {c.e.label}
        </span>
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
  const m = post!.marks[c.e.id];
  const lb = !!post!.lmarks?.[c.e.id];
  if (post!.readonly)
    return (
      <span className={`te te-post${post!.live ? ' is-live' : ''}${m ? ` m-${m}` : ''}`}>
        <span className={`te-l${lb ? ' is-bad' : ''}`}>{[c.e.label, c.e.lbl].filter(Boolean).join(' ')}</span>
        <span className="te-v">{c.e.amt}</span>
      </span>
    );
  const v = parseNum(c.e.amt);
  const what = `${SIDE[c.e.side]} ${c.e.k} ${accName(c.e.k)}`;
  return (
    <span className={`te te-in te-post te-edit${m ? ` m-${m}` : ''}`}>
      <span className="te-row">
        {c.e.label && <span className="te-l">{c.e.label}</span>}
        <GkInput e={c.e} post={post!} bad={lb} what={what} />
        <button type="button" className="te-x" onClick={() => post!.remove(c.e.id)} aria-label="Eintrag entfernen">
          <IconX size={13} />
        </button>
      </span>
      <input
        className="te-amt"
        inputMode="decimal"
        autoComplete="off"
        placeholder="Betrag"
        value={c.e.amt}
        onChange={(e) => post!.set(c.e.id, formatAmount(e.target.value))}
        onBlur={() => {
          if (!Number.isNaN(v) && c.e.amt.trim()) post!.set(c.e.id, eur(v));
        }}
        aria-label={`Betrag ${what}`}
      />
    </span>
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
                <td>{S[i] && <CellView c={S[i]} hl={p.hl} post={p.post} />}</td>
                <td>{H[i] && <CellView c={H[i]} hl={p.hl} post={p.post} />}</td>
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

const TYPE_LABEL: Record<string, string> = { A: 'Aktiv', P: 'Passiv', W: 'Aufwand', E: 'Ertrag', X: 'Abschluss' };

/**
 * Konten als T-Konten-Karten (wie im DHBW-T-Konten-Trainer): Kopf S | Konto + Kontoart | H,
 * Eintraege links und rechts, unten Summe Soll und Summe Haben – gruen, sobald ausgeglichen.
 */
function TGridView(p: ViewProps) {
  const A = useMemo(() => accountsAt(p.task, p.upto, p.withAB), [p.task, p.upto, p.withAB]);
  const sbv = useMemo(() => Object.fromEntries(p.task.sb.map((x) => [x.k, x.v])), [p.task]);
  const amount = (c: Cell, cells: Cell[]): number => {
    if (c.kind === 'entry') return c.e.v;
    // eigener (falscher) Schlussbestand zaehlt nicht, wenn die Loesung daneben steht
    if (c.kind === 'post') return cells.some((x) => x.kind === 'sbSol') ? 0 : parseNum(c.e.amt) || 0;
    if (c.kind === 'sbSol') return c.v;
    return 0;
  };
  return (
    <div className="tgrid">
      {accountOrder(p.task).map((k) => {
        const a = A[k] ?? { k, S: [], H: [] };
        const S = cellsOf(a, 'S', p, sbv);
        const H = cellsOf(a, 'H', p, sbv);
        const sS = S.reduce((x, c) => x + amount(c, S), 0);
        const sH = H.reduce((x, c) => x + amount(c, H), 0);
        const bal = sS > 0 && near(sS, sH);
        const isNew = a.S.concat(a.H).some((e) => e.step === p.hl);
        const type = ACC[k]?.type ?? 'X';
        return (
          <section key={k} data-acc={k} className={`tk${k === '8020' ? ' tk-wide' : ''}${isNew ? ' has-new' : ''}${bal ? ' is-bal' : ''}`} aria-label={`${k} ${accName(k)}`}>
            <header className="tk-h">
              <span className="tk-sd">S</span>
              <span className="tk-n">
                <b>{k}</b> {accName(k)} <span className={`tk-badge tk-badge-${type}`}>{TYPE_LABEL[type]}</span>
              </span>
              <span className="tk-sd">H</span>
            </header>
            <div className="tk-b">
              {(['S', 'H'] as const).map((side) => (
                <div key={side} className="tk-c">
                  {(side === 'S' ? S : H).map((c, i) => (
                    <CellView key={c.kind === 'post' ? `p${c.e.id}` : i} c={c} hl={p.hl} post={p.post} />
                  ))}
                </div>
              ))}
            </div>
            <div className="tk-f" aria-label={`Summe Soll ${eur(sS)} Euro, Summe Haben ${eur(sH)} Euro`}>
              <span>
                <i>Σ Soll</i> {eur(sS)}
              </span>
              <span>
                <i>Σ Haben</i> {eur(sH)}
              </span>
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
          .filter((a) => a.s && !a.pre)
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


/** Wohin kommen die vorgemachten Eintraege? Buchungssatz-Feld, Konten oder Schlussbestaende. */
type WatchTarget = 'book' | 'post' | 'sb';

/** Ergebnis von Teil 1 (Buchungssatz bilden). */
interface Booked {
  ok: boolean;
  /** auf Anhieb richtig */
  first: boolean;
  watched?: boolean;
  shown?: boolean;
}

/**
 * Arbeitsbereich einer T-Konten-Aufgabe. Je Geschaeftsfall zwei Teile:
 * 1. Buchungssatz bilden, 2. den Buchungssatz in die Konten eintragen.
 */
export function TKontoScreen({ taskId, onClose }: { taskId: string; onClose: () => void }) {
  const p = useProgress();
  const task = TASK_BY_ID[taskId];
  const st = p.a4[taskId] ?? emptyState();
  const N = task.steps.length;
  const withEB = hasEB(task);
  const withSB = task.sb.length > 0;
  const ebDone = !withEB || !!st.eb || st.pos > 0 || !!st.sb;

  const [pending, setPending] = useState<PostEntry[]>([]);
  const [focusId, setFocusId] = useState<number | null>(null);
  const nextId = useRef(1);
  const [tries, setTries] = useState(0);
  const [warn, setWarn] = useState<string | null>(null);
  const [hint, setHint] = useState<{ msg: string; lines: HintLine[]; lbl?: LabelHint[] } | null>(null);
  const [marks, setMarks] = useState<Record<number, Mark>>({});
  const [lmarks, setLmarks] = useState<Record<number, boolean>>({});
  const [final, setFinal] = useState<Final | null>(null);
  const [sbRes, setSbRes] = useState<Record<string, boolean> | null>(null);
  // Schlussbestaende: ein Tipp-Durchgang, gewertet wird der erste Versuch
  const [sbTries, setSbTries] = useState(0);
  const sbFirst = useRef(0);
  const [sbHint, setSbHint] = useState<{ msg: string; lines: string[] } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [watch, setWatch] = useState<(Watch & { target: WatchTarget }) | null>(null);
  const [autoWatch, setAutoWatch] = useState(false);
  const chain = useRef(false);
  const [sbWatched, setSbWatched] = useState(false);
  // Teil 1: Buchungssatz bilden
  const [sub, setSub] = useState<'book' | 'post'>('book');
  const [rows, setRows] = useState<Rows>(() => emptyRows(2));
  const [bookMarks, setBookMarks] = useState<Record<string, BMark>>({});
  const [booked, setBooked] = useState<Booked | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const accRef = useRef<HTMLElement>(null);
  const gfRef = useRef<HTMLDivElement>(null);
  // Aufgabenstellung steht oben und ist aufgeklappt; zuklappen geht per Tipp auf die Ueberschrift
  const [showTask, setShowTask] = useState(true);

  useLayoutEffect(() => {
    a4Init(taskId);
  }, [taskId]);

  const phase: 'eb' | 'steps' | 'sb' | 'done' = !ebDone ? 'eb' : st.pos < N ? 'steps' : !withSB || (st.sb && !sbRes) ? 'done' : 'sb';
  const item = phase === 'eb' ? ebItem(task) : phase === 'steps' ? stepItem(task, st.pos) : null;
  const booking = phase === 'steps' && sub === 'book';
  const label = phase === 'steps' ? postLabel(task, st.pos) : '';
  /** Schritt fuer die Gegenkonten der eigenen Eintraege */
  const stepKey: number | 'eb' | 'sb' = phase === 'eb' ? 'eb' : phase === 'sb' ? 'sb' : st.pos;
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
    setLmarks({});
    setFinal(null);
    setSub('book');
    setRows(emptyRows(2));
    setBookMarks({});
    setBooked(null);
  };

  const watching = !!watch && !watch.done;
  const sbLocked = phase === 'sb' && !!sbRes;
  const post: PostMode | undefined =
    (item && !final && !booking) || phase === 'sb'
      ? {
          entries: pending,
          focusId: watching || sbLocked ? null : focusId,
          marks,
          lmarks,
          readonly: watching || sbLocked,
          live: watching,
          accounts: taskAccounts(task),
          add: (k, side) => {
            const id = nextId.current++;
            setPending((x) => [...x, { id, k, side, amt: '', label, lbl: '' }]);
            setFocusId(id);
            setMarks({});
            setLmarks({});
            setWarn(null);
          },
          set: (id, amt) => setPending((x) => x.map((e) => (e.id === id ? { ...e, amt } : e))),
          setLbl: (id, lbl) => {
            setPending((x) => x.map((e) => (e.id === id ? { ...e, lbl } : e)));
            setLmarks((m) => (m[id] ? { ...m, [id]: false } : m));
          },
          remove: (id) => {
            setPending((x) => x.filter((e) => e.id !== id));
            setMarks({});
            setLmarks({});
          },
        }
      : undefined;

  // ---------- Teil 1: Buchungssatz bilden ----------

  /** Weiter zu Teil 2: der (richtige) Buchungssatz steht fest, jetzt in die Konten. */
  const toPost = (b: Booked) => {
    setBooked(b);
    setSub('post');
    setTries(0);
    setHint(null);
    setWarn(null);
    setBookMarks({});
  };

  const editRows = (r: Rows) => {
    setRows(r);
    setBookMarks({});
    setWarn(null);
  };

  const checkBook = () => {
    if (!item) return;
    const s = collectRows(rows.S);
    const h = collectRows(rows.H);
    if (typeof s === 'string' || typeof h === 'string') return setWarn(typeof s === 'string' ? s : (h as string));
    if (!s.length || !h.length) return setWarn('Bilde zuerst den Buchungssatz: Konto und Betrag im Soll und im Haben.');
    const res = checkBooking(item, s, h);
    if (tries === 0) a4First(taskId, st.pos, res.ok, res.ok ? undefined : res.cat);
    if (res.ok) {
      toPost({ ok: true, first: tries === 0 });
      return;
    }
    if (tries === 0) {
      setTries(1);
      const lines = hintLines(item, res.rows);
      setHint({ msg: res.msg, lines });
      const m: Record<string, BMark> = {};
      for (const l of lines) if (l.ui) m[`${l.ui.side}${l.ui.i}`] = l.st === 'ok' ? 'ok' : l.st === 'bad' ? 'bad' : 'warn';
      setBookMarks(m);
      navigator.vibrate?.(40);
      return;
    }
    // zweiter Fehlversuch: richtigen Buchungssatz zeigen, dann selbst eintragen
    navigator.vibrate?.(40);
    toPost({ ok: false, first: false });
  };

  const skipBook = () => {
    if (tries === 0) a4First(taskId, st.pos, false, 'Lösung angesehen');
    toPost({ ok: false, first: false, shown: true });
  };

  // ---------- Teil 2: in die Konten eintragen ----------

  const finish = (res: BookingResult | null, ok: boolean, skip = false) => {
    setFinal({ res, ok, firstOk: ok && tries === 0 && (phase === 'eb' || !!booked?.first), skip });
    setHint(null);
    setWarn(null);
    setPending([]);
    setMarks({});
    setLmarks({});
    if (!ok) navigator.vibrate?.(40);
  };

  const check = () => {
    if (!item || final) return;
    if (!pending.length) return setWarn('Trag die Buchung in die Konten ein: Tippe beim richtigen Konto in der Soll- oder Haben-Spalte auf „+“.');
    if (pending.some((e) => Number.isNaN(parseNum(e.amt)))) return setWarn('Jeder Eintrag braucht einen Betrag.');
    if (pending.some((e) => !e.lbl.trim())) return setWarn(LBL_WARN);
    const sE = pending.filter((e) => e.side === 'S');
    const hE = pending.filter((e) => e.side === 'H');
    const toRows = (l: PostEntry[]): Row[] => l.map((e) => [e.k, parseNum(e.amt)]);
    const res = checkBooking(item, toRows(sE), toRows(hE));
    // Gegenkonto nur bei Eintraegen pruefen, deren Konto und Seite stimmen
    const inSol = (e: PostEntry) => (e.side === 'S' ? item.S : item.H).some(([k]) => k === e.k);
    const badL = pending.filter((e) => inSol(e) && !labelOk(e.lbl, countersOf(task, stepKey, e.k, e.side)));
    const ok = res.ok && !badL.length;
    if (!ok && tries === 0) {
      setTries(1);
      const lines = res.ok ? [] : hintLines(item, res.rows);
      const tip = phase === 'eb' ? 'Woher kommen die Anfangsbestände?' : 'Welches Konto steht im Buchungssatz auf der anderen Seite?';
      setHint({
        msg: res.ok
          ? 'Die Beträge stimmen – aber nicht jedes Gegenkonto.'
          : phase === 'eb'
            ? 'Noch nicht alle Anfangsbestände stimmen – vergleich deine Einträge mit der Aufgabe.'
            : 'Die Einträge passen noch nicht zum Buchungssatz.',
        lines,
        lbl: badL.map((e) => ({ k: e.k, side: e.side, t: `„${e.lbl.trim()}“ passt als Gegenkonto nicht. ${tip}` })),
      });
      const m: Record<number, Mark> = {};
      for (const l of lines) {
        if (!l.ui) continue;
        const e = (l.ui.side === 'S' ? sE : hE)[l.ui.i];
        if (e) m[e.id] = l.st === 'ok' ? 'ok' : l.st === 'bad' ? 'bad' : 'warn';
      }
      const lm: Record<number, boolean> = {};
      for (const e of badL) {
        lm[e.id] = true;
        if (!m[e.id] || m[e.id] === 'ok') m[e.id] = 'warn';
      }
      setMarks(m);
      setLmarks(lm);
      navigator.vibrate?.(40);
      return;
    }
    finish(res, ok);
  };

  const skip = () => finish(null, false, true);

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

  /** Loesung der Schlussbestaende als eigene Eintraege (Zuschauen). */
  const sbSolution = (): PostEntry[] => task.sb.map(({ k, v }) => ({ id: nextId.current++, k, side: sbSide(k), amt: eur(v), label: '', lbl: 'SBK' }));

  const checkSB = (mode: 'check' | 'skip' | 'watch' = 'check') => {
    const n = task.sb.length;
    setWarn(null);
    if (mode === 'check') {
      if (!pending.length) return setWarn('Trag die Schlussbestände ein: beim Bestandskonto auf der richtigen Seite auf „+“ tippen, Gegenkonto und Saldo schreiben.');
      if (pending.some((e) => Number.isNaN(parseNum(e.amt)))) return setWarn('Jeder Eintrag braucht einen Betrag.');
      if (pending.some((e) => !e.lbl.trim())) return setWarn(LBL_WARN);
      const res: Record<string, boolean> = {};
      const m: Record<number, Mark> = {};
      const lm: Record<number, boolean> = {};
      let lblWrong = 0;
      for (const { k, v } of task.sb) {
        const mine = pending.filter((e) => e.k === k);
        const one = mine.length === 1 ? mine[0] : null;
        const amtOk = !!one && one.side === sbSide(k) && near(parseNum(one.amt), v);
        const lOk = !!one && labelOk(one.lbl, ['8010']);
        res[k] = amtOk && lOk;
        if (amtOk && !lOk) lblWrong++;
        for (const e of mine) {
          m[e.id] = res[k] ? 'ok' : amtOk ? 'warn' : 'bad';
          if (amtOk && !lOk) lm[e.id] = true;
        }
      }
      // Eintraege in Konten ohne Schlussbestand (z. B. schon abgeschlossene Erfolgskonten)
      const extra = pending.filter((e) => !(e.id in m));
      for (const e of extra) m[e.id] = 'bad';
      const ok = Object.values(res).filter(Boolean).length;
      if (sbTries === 0) sbFirst.current = ok;
      setMarks(m);
      setLmarks(lm);
      if ((ok < n || extra.length) && sbTries === 0) {
        setSbTries(1);
        const missing = task.sb.filter((x) => !pending.some((e) => e.k === x.k)).length;
        const red = Object.values(m).filter((x) => x === 'bad').length;
        const lines = [
          missing ? `Bei ${missing} ${missing === 1 ? 'Bestandskonto fehlt' : 'Bestandskonten fehlt'} der Schlussbestand noch.` : '',
          red ? 'Rot: falscher Betrag, falsche Seite – oder dieses Konto bekommt hier keinen Schlussbestand.' : '',
          lblWrong ? 'Gelb: Der Saldo stimmt, das Gegenkonto nicht. Wohin geht der Saldo eines Bestandskontos?' : '',
        ].filter(Boolean);
        setSbHint({ msg: `${ok} von ${n} Schlussbeständen stimmen.`, lines });
        navigator.vibrate?.(40);
        return;
      }
      setSbHint(null);
      setSbWatched(false);
      setSbRes(res);
      a4SetSB(taskId, [sbFirst.current, n]);
      completeLesson(null, sbFirst.current / n, 10);
      if (ok < n) navigator.vibrate?.(40);
      return;
    }
    // Loesung oder Vorgemacht
    const first = sbTries ? sbFirst.current : 0;
    if (mode === 'watch') {
      const sol = sbSolution();
      setPending(sol);
      setMarks(Object.fromEntries(sol.map((e) => [e.id, 'ok' as Mark])));
    } else {
      setPending([]);
      setMarks({});
    }
    setLmarks({});
    setSbHint(null);
    setSbWatched(mode === 'watch');
    setSbRes(Object.fromEntries(task.sb.map((x) => [x.k, mode === 'watch'])));
    a4SetSB(taskId, [first, n]);
    completeLesson(null, first / n, 10);
  };

  /** Ergebnis der Schlussbestaende gelesen: Aufgabe fertig. */
  const finishSB = () => {
    setSbRes(null);
    setPending([]);
    setMarks({});
    setLmarks({});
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

  /** Vorgemachte Zeile in den Buchungssatz schreiben (erste leere Zeile der Seite, sonst neue). */
  const putRow = (side: Side, k: string, v: number) =>
    setRows((r) => {
      const list = [...r[side]];
      const i = list.findIndex((s) => !s.k && !s.text.trim() && !s.amt.trim());
      const slot = { k, text: '', amt: eur(v) };
      if (i >= 0) list[i] = slot;
      else list.push(slot);
      return { ...r, [side]: list };
    });

  const applyThought = (x: Thought, target: WatchTarget, scroll = true) => {
    if (!x.k || !x.side || x.v == null) return;
    const { k, side, v } = x;
    if (target === 'book') {
      putRow(side, k, v);
      // Feld mit dem neuen Eintrag ins Bild holen – der Gedanke dazu steht direkt darueber
      if (scroll) requestAnimationFrame(() => ref.current?.querySelector('.a4-step .bk')?.scrollIntoView({ block: 'nearest', behavior: reduceMotion() ? 'auto' : 'smooth' }));
      return;
    }
    const id = nextId.current++;
    const lbl = target === 'sb' ? 'SBK' : counterText(countersOf(task, stepKey, k, side));
    setPending((l) => [...l, { id, k, side, amt: eur(v), label, lbl }]);
    if (scroll) requestAnimationFrame(() => scrollToAcc(k));
  };

  const startWatch = () => {
    if (watching) return;
    const target: WatchTarget | null = phase === 'eb' ? 'post' : phase === 'sb' ? 'sb' : phase === 'steps' ? sub : null;
    const th =
      phase === 'eb' ? thinkOpening(task) : phase === 'sb' ? thinkClosing(task) : phase === 'steps' && item ? thinkStep(task, st.pos, sub === 'post', item.q) : null;
    if (!th || !target) return;
    if (booking && tries === 0) a4First(taskId, st.pos, false, 'Lösung angesehen');
    setMarks({});
    setLmarks({});
    setHint(null);
    setSbHint(null);
    setWarn(null);
    if (target === 'book') {
      setRows(emptyRows(2));
      setBookMarks({});
    } else setPending([]);
    if (target === 'sb') setSbRes(null);
    setWatch({ th, shown: 0, done: false, target });
    // Lösungsweg ins Bild holen (am Handy liegt er unter der Aufgabe)
    requestAnimationFrame(() => ref.current?.querySelector('.think')?.scrollIntoView({ block: 'start', behavior: reduceMotion() ? 'auto' : 'smooth' }));
  };

  const endWatch = () => {
    if (!watch) return;
    setWatch((w) => w && { ...w, shown: w.th.length, done: true });
    if (watch.target === 'sb') checkSB('watch');
    else if (watch.target === 'book') {
      toPost({ ok: false, first: false, watched: true });
      // "Naechsten Schritt zeigen": gleich weiter zuschauen, wie eingetragen wird
      if (chain.current) setAutoWatch(true);
    } else {
      chain.current = false;
      setFinal({ res: null, ok: false, firstOk: false, skip: true, watched: true });
      setPending([]);
      setMarks({});
    }
  };

  /** Rest ohne Animation zeigen. */
  const showAll = () => {
    if (!watch || watch.done) return;
    watch.th.slice(watch.shown).forEach((x) => applyThought(x, watch.target, false));
    endWatch();
  };

  const stopWatch = () => {
    chain.current = false;
    const t = watch?.target;
    setWatch(null);
    if (t === 'book') setRows(emptyRows(2));
    else setPending([]);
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
      applyThought(watch.th[watch.shown], watch.target);
      setWatch((w) => w && { ...w, shown: w.shown + 1 });
    }, delay);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watch]);

  // automatisch weiter zuschauen (naechster Schritt oder Teil 2)
  useEffect(() => {
    if (!autoWatch || final || (watch && !watch.done)) return;
    if (phase === 'eb' || phase === 'steps' || phase === 'sb') {
      setAutoWatch(false);
      startWatch();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoWatch, phase, st.pos, final, watch, sub]);

  const restart = () => {
    a4Reset(taskId);
    resetStep();
    setSbRes(null);
    setSbTries(0);
    setSbHint(null);
    setSbWatched(false);
    setConfirmReset(false);
  };

  // In der Liste der Geschaeftsfaelle: aktuellen markieren, erledigte grau
  const gfCur = phase === 'steps' && task.steps[st.pos].ph === 'gf' ? task.steps.slice(0, st.pos).filter((x) => x.ph === 'gf').length : -1;
  const gfDone = task.steps.slice(0, phase === 'steps' ? st.pos : phase === 'eb' ? 0 : N).filter((x) => x.ph === 'gf').length;
  useEffect(() => {
    gfRef.current?.querySelectorAll('li').forEach((li, i) => {
      li.classList.toggle('is-cur', i === gfCur);
      li.classList.toggle('is-done', i < gfDone && i !== gfCur);
    });
  }, [gfCur, gfDone]);

  const phs = phases(task);
  const sbMode: SbMode | undefined = phase === 'sb' ? { res: sbRes } : undefined;
  const sbOk = sbRes ? Object.values(sbRes).filter(Boolean).length : 0;
  const stepCount = (withEB ? 1 : 0) + N + (withSB ? 1 : 0);
  const doneCount = (withEB && ebDone ? 1 : 0) + posted + (st.sb ? 1 : 0) + (phase === 'eb' && final ? 1 : 0);
  const stepNo = (withEB ? 2 : 1) + st.pos;
  const stepTotal = (withEB ? 1 : 0) + N;
  const ebEntries = task.acc.filter((a) => a.s && !a.pre);
  const preEntries = task.acc.filter((a) => a.s && a.pre);
  const footWatch = watching ? <Footer status="idle" primary={{ label: 'Alles zeigen', onClick: showAll }} secondary={[{ label: 'Selbst weitermachen', onClick: stopWatch }]} /> : null;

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
          <div className="ex-head">{task.cat ?? 'T-Konten und Abschluss'}</div>
          <h1 className="a4-title">{task.t}</h1>
          <div className="a4-phases">
            {withEB && <span className={`a4-ph${ebDone ? ' is-done' : ' is-cur'}`}>Anfangsbestände</span>}
            {phs.map(({ ph, idx }) => {
              const done = idx.filter((i) => i < posted).length;
              const cur = phase === 'steps' && idx.includes(st.pos);
              return (
                <span key={ph} className={`a4-ph${done === idx.length ? ' is-done' : cur ? ' is-cur' : ''}`}>
                  {PHASE_NAME[ph]} {done}/{idx.length}
                </span>
              );
            })}
            {withSB && <span className={`a4-ph${st.sb ? ' is-done' : phase === 'sb' ? ' is-cur' : ''}`}>{PHASE_NAME.sb}</span>}
          </div>
        </div>

        <div className="a4-grid">
          <div className="a4-main">
            <details className="task-ctx a4-task" open={showTask} onToggle={(e) => setShowTask(e.currentTarget.open)}>
              <summary className="task-l">
                <span>Aufgabenstellung</span>
              </summary>
              <p>{task.ctx}</p>
              {ebEntries.length > 0 && (
                <>
                  <div className="a4-sub">Anfangsbestände</div>
                  <OpeningTable task={task} />
                </>
              )}
              {preEntries.length > 0 && (
                <>
                  <div className="a4-sub">Steht schon in den Konten</div>
                  <ul className="a4-abl">
                    {preEntries.map((a) => (
                      <li key={`${a.k}${a.s}`}>
                        <b>{a.k}</b> {accName(a.k)}: {a.l ? `${a.l} ` : ''}
                        {eur(a.v)} € im {SIDE[a.s as Side]}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {task.gf && (
                <>
                  <div className="a4-sub">Geschäftsfälle</div>
                  <div ref={gfRef}>
                    <Html className="a4-gf" html={task.gf} />
                  </div>
                </>
              )}
              {task.abl.length > 0 && (
                <>
                  <div className="a4-sub">Abschlussangaben</div>
                  <ul className="a4-abl">
                    {task.abl.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                </>
              )}
            </details>

            {item && (
              <div className="a4-step">
                <div className="a4-step-row">
                  <span className="a4-step-h">
                    {phase === 'eb' ? 'Schritt 1 · Anfangsbestände' : `Schritt ${stepNo} von ${stepTotal} · ${PHASE_NAME[task.steps[st.pos].ph]}`}
                  </span>
                </div>
                {phase === 'steps' && (
                  <ol className="a4-parts" aria-label="Ablauf">
                    <li className={booking ? 'is-cur' : 'is-done'}>
                      <b>1</b> Buchungssatz bilden
                    </li>
                    <li className={booking ? '' : final ? 'is-done' : 'is-cur'}>
                      <b>2</b> In die Konten eintragen
                    </li>
                  </ol>
                )}

                {phase === 'eb' ? (
                  <>
                    <p className="q-text">Übertrag die Anfangsbestände aus der Aufgabenstellung in die Konten – mit Gegenkonto, wie in der Klausur.</p>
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
                    {booking && (
                      <>
                        {item.ask && <div className="ask">{item.ask}</div>}
                        {/* Beim Vormachen stehen die Gedanken ueber dem Feld, das sich darunter fuellt */}
                        {watch && <ThinkPanel w={watch} onAll={showAll} />}
                        <BookingEditor rows={rows} onChange={editRows} marks={bookMarks} locked={watching} />
                      </>
                    )}
                    {!booking && booked && (
                      <div className="a4-booked">
                        <ResultBox tone={booked.ok ? 'ok' : 'warn'}>
                          <div className="rbox-t">
                            {booked.ok
                              ? booked.first
                                ? 'Buchungssatz richtig.'
                                : 'Buchungssatz richtig (mit Tipp).'
                              : booked.watched
                                ? 'Vorgemacht – so lautet der Buchungssatz.'
                                : 'So lautet der Buchungssatz richtig.'}
                            {!final && ' Jetzt trägst du ihn in die Konten ein.'}
                          </div>
                        </ResultBox>
                        <SolutionTable S={item.S} H={item.H} />
                      </div>
                    )}
                  </>
                )}

                {watch && !booking && <ThinkPanel w={watch} onAll={showAll} />}

                {!final && !watching && !booking && (
                  <div className="a4-how">
                    <span>
                      Trag {phase === 'eb' ? 'die Beträge' : 'jede Zeile des Buchungssatzes'} in die Konten ein: beim Konto in der Soll- oder Haben-Spalte auf <b>+</b> tippen, Gegenkonto und Betrag schreiben.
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
                      items={[
                        ...hint.lines.map((l) =>
                          l.st === 'miss'
                            ? { st: 'bad' as const, label: 'Fehlt', title: booking ? 'Noch ein Konto' : 'Noch ein Eintrag', side: SIDE[l.side], text: l.t }
                            : { st: l.st, title: nm(l.k!), side: SIDE[l.side], text: l.st === 'ok' ? '' : l.t },
                        ),
                        ...(hint.lbl ?? []).map((l) => ({ st: 'warn' as const, label: 'Gegenkonto', title: nm(l.k), side: SIDE[l.side], text: l.t })),
                      ]}
                    />
                    <p className="fb-x">{booking ? 'Korrigier deinen Buchungssatz und prüf nochmal.' : 'Korrigier deine Einträge in den Konten und prüf nochmal.'}</p>
                  </Reveal>
                )}

                {final && (
                  <Reveal className="explain">
                    <ResultBox tone={final.ok ? 'ok' : final.skip ? 'warn' : 'bad'}>
                      <div className="rbox-t">
                        {final.watched
                          ? 'Vorgemacht – die Einträge stehen jetzt blau markiert in den Konten.'
                          : final.ok
                            ? 'Richtig eingetragen – steht jetzt blau markiert in den Konten.'
                            : final.skip
                              ? 'Lösung – so steht es jetzt in den Konten.'
                              : 'Nicht ganz. Die richtigen Einträge stehen jetzt in den Konten.'}
                      </div>
                    </ResultBox>
                    {phase === 'eb' && !final.ok && !final.watched && (
                      <>
                        <div className="lbl">Anfangsbestände</div>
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
                <p className="q-text">Schließ die Bestandskonten ab: Trag in jedes Bestandskonto den Saldo ein – auf der richtigen Seite und mit Gegenkonto.</p>
                <div className="ask">Saldo = größere Seite minus kleinere Seite. Er kommt auf die kleinere Seite, damit das Konto aufgeht.</div>
                {watch && <ThinkPanel w={watch} onAll={showAll} />}
                {warn && !sbRes && (
                  <div className="fb-block" role="status">
                    <ResultBox tone="warn">
                      <div className="rbox-t">{warn}</div>
                    </ResultBox>
                  </div>
                )}
                {sbHint && !sbRes && (
                  <Reveal className="fb-block" role="status">
                    <ResultBox tone="bad">
                      <div className="rbox-t">{sbHint.msg}</div>
                    </ResultBox>
                    {sbHint.lines.map((x) => (
                      <p key={x} className="fb-x">
                        {x}
                      </p>
                    ))}
                    <p className="fb-x">Korrigier deine Einträge in den Konten und prüf nochmal.</p>
                  </Reveal>
                )}
                {sbRes && sbWatched && (
                  <div className="rbox rbox-warn">
                    <div className="rbox-t">Vorgemacht – alle Schlussbestände stehen jetzt in den Konten.</div>
                    {task.gew != null && <p className="rbox-p">Gewinn laut GuV: {eur(task.gew)} €.</p>}
                  </div>
                )}
                {sbRes && !sbWatched && (
                  <div className={`rbox rbox-${sbOk === task.sb.length ? 'ok' : 'bad'}`}>
                    <div className="rbox-t">
                      {sbOk} von {task.sb.length} Schlussbeständen stimmen.
                    </div>
                    <p className="rbox-p">
                      {sbOk === task.sb.length
                        ? `Alle Bestandskonten sind abgeschlossen.${task.gew != null ? ` Gewinn laut GuV: ${eur(task.gew)} €.` : ''}`
                        : 'Rot oder gelb markierte Einträge stimmen nicht – die richtigen Schlussbestände stehen jetzt grün daneben (SBK).'}
                    </p>
                  </div>
                )}
              </div>
            )}

            {phase === 'done' && (
              <div className="a4-step">
                <div className="a4-step-row">
                  <span className="a4-step-h">Aufgabe abgeschlossen</span>
                </div>
                <div className={`rbox rbox-${st.bad.length === 0 && (!st.sb || st.sb[0] === st.sb[1]) ? 'ok' : 'warn'}`}>
                  <div className="rbox-t">
                    {st.ok.length} von {N} Buchungssätzen auf Anhieb richtig
                    {st.sb ? ` · ${st.sb[0]} von ${st.sb[1]} Schlussbeständen` : ''}
                  </div>
                  <p className="rbox-p">
                    {task.gew != null ? `Gewinn laut GuV: ${eur(task.gew)} €. ` : ''}
                    Alle Buchungen{withSB ? ' und Schlussbestände' : ''} siehst du in den Konten.
                  </p>
                </div>
                <div className="a4-actions">
                  <Btn variant="ghost" onClick={() => setConfirmReset(true)}>
                    Von vorn beginnen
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
              {item && !final && !watching && phase === 'steps' && !booking && (
                <div className="a4-pin-task">
                  <span className="a4-pin-l">Jetzt eintragen</span>
                  <span className="a4-pin-b">{bookingLine(item.S, item.H)}</span>
                </div>
              )}
              {item && !final && !watching && phase === 'eb' && (
                <div className="a4-pin-task">
                  <span className="a4-pin-l">Anfangsbestände</span>
                  <div className="a4-pin-eb">
                    {ebEntries.map((a) => (
                      <span key={`${a.k}${a.s}`} className="a4-pin-chip">
                        <b>{a.k}</b> {eur(a.v)} {a.s === 'S' ? 'Soll' : 'Haben'}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {phase === 'sb' && !sbRes && !watching && (
                <div className="a4-pin-task">
                  <span className="a4-pin-l">Schlussbestände</span>
                  <span className="a4-pin-q">Saldo jedes Bestandskontos eintragen: auf der richtigen Seite „+“, Gegenkonto und Betrag.</span>
                </div>
              )}
            </div>
            <AccountsView task={task} upto={posted} withAB={withAB} hl={hl} view={view} sb={sbMode} showSB={phase === 'done' && withSB} post={post} />
          </aside>
        </div>

        {phase !== 'done' && (ebDone || st.pos > 0) && (withEB || st.pos > 0) && (
          <div className="a4-reset">
            <Btn variant="plain" small onClick={() => setConfirmReset(true)}>
              Aufgabe von vorn beginnen
            </Btn>
          </div>
        )}
      </main>

      {item && footWatch}
      {item && !watching && booking && (
        <Footer
          status="idle"
          primary={{ label: tries ? 'Nochmal prüfen' : 'Prüfen', onClick: checkBook }}
          secondary={[
            { label: 'Zuschauen', onClick: startWatch },
            { label: 'Lösung', onClick: skipBook },
          ]}
        />
      )}
      {item && !watching && !booking && (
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
                        chain.current = true;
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
      {phase === 'sb' && footWatch}
      {phase === 'sb' && !watching && (
        <Footer
          status={sbRes ? (sbWatched ? 'skip' : sbOk === task.sb.length ? (sbTries ? 'okTip' : 'ok') : 'bad') : 'idle'}
          title={sbRes ? (sbWatched ? 'Vorgemacht' : sbOk === task.sb.length ? (sbTries ? 'Richtig mit Tipp' : 'Alles richtig!') : 'Nicht ganz') : undefined}
          sub={sbRes && !sbWatched ? `${sbOk} von ${task.sb.length} Schlussbeständen` : undefined}
          primary={sbRes ? { label: 'Fertig', onClick: finishSB } : { label: sbTries ? 'Nochmal prüfen' : 'Prüfen', onClick: () => checkSB() }}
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
          <p className="modal-s">Alle Einträge dieser Aufgabe werden zurückgesetzt. Deine XP und die anderen Aufgaben bleiben.</p>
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
