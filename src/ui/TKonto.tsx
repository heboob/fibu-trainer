import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { eur, near, parseNum } from '../domain/format';
import {
  PHASE_NAME,
  TASK_BY_ID,
  accName,
  accountOrder,
  accountsAt,
  phases,
  sbSide,
  stepItem,
  sum,
  taskAccounts,
  type A4Task,
  type TAccount,
  type TEntry,
} from '../domain/tkonto';
import type { Side } from '../domain/types';
import { a4Advance, a4First, a4Reset, a4SetSB, completeLesson, updateSettings, useProgress, type A4State, type TView } from '../store/progress';
import { Btn, Footer, Html, Modal, ProgressBar } from './common';
import { BookingExercise } from './exercises/Booking';
import { IconX } from './icons';

const emptyState = (): A4State => ({ pos: 0, ok: [], bad: [], t: 0 });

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
}

interface ViewProps {
  task: A4Task;
  upto: number;
  /** neu gebuchter Schritt (hervorheben) */
  hl: number | null;
  /** Schlussbestaende eingeben */
  sb?: SbMode;
  /** Schlussbestaende der Loesung zeigen */
  showSB?: boolean;
}

/** Eintraege einer Seite inkl. Schlussbestand (Eingabe oder Loesung). */
type Cell = { kind: 'entry'; e: TEntry } | { kind: 'sbIn'; k: string } | { kind: 'sbSol'; v: number } | { kind: 'sum'; v: number };

function cellsOf(a: TAccount, side: Side, p: ViewProps, sbv: Record<string, number>): Cell[] {
  const cells: Cell[] = a[side].map((e) => ({ kind: 'entry', e }));
  const hasSb = sbv[a.k] != null && sbSide(a.k) === side;
  if (hasSb && p.sb) cells.push({ kind: 'sbIn', k: a.k });
  // Loesung zeigen: am Ende immer, beim Pruefen nur dort, wo der eigene Wert falsch war
  if (hasSb && (p.showSB || p.sb?.res?.[a.k] === false)) cells.push({ kind: 'sbSol', v: sbv[a.k] });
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

function CellView({ c, hl, sb }: { c: Cell; hl: number | null; sb?: SbMode }) {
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
  const r = sb!.res?.[c.k];
  return (
    <label className={`te te-in${r === true ? ' m-ok' : r === false ? ' m-bad' : ''}`}>
      <span className="te-l">SBK</span>
      <input
        inputMode="decimal"
        autoComplete="off"
        placeholder="Saldo"
        value={sb!.vals[c.k] ?? ''}
        disabled={!!sb!.res}
        onChange={(e) => sb!.set(c.k, e.target.value)}
        onBlur={(e) => {
          const v = parseNum(e.target.value);
          if (!Number.isNaN(v)) sb!.set(c.k, eur(v));
        }}
        aria-label={`Schlussbestand ${c.k} ${accName(c.k)}`}
      />
    </label>
  );
}

/** Konten als Tabelle wie in der Klausur: Konto | Soll | Haben. */
function TableView(p: ViewProps) {
  const A = useMemo(() => accountsAt(p.task, p.upto), [p.task, p.upto]);
  const sbv = useMemo(() => Object.fromEntries(p.task.sb.map((x) => [x.k, x.v])), [p.task]);
  return (
    <table className="ktab">
      <thead>
        <tr>
          <th>Konto</th>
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
          <tbody key={k} className={a.S.concat(a.H).some((e) => e.step === p.hl) ? 'has-new' : ''}>
            {Array.from({ length: n }, (_, i) => (
              <tr key={i}>
                {i === 0 && (
                  <th scope="rowgroup" rowSpan={n + (total != null ? 1 : 0)} className="ktab-k">
                    <b>{k}</b> {accName(k)}
                  </th>
                )}
                <td>{S[i] && <CellView c={S[i]} hl={p.hl} sb={p.sb} />}</td>
                <td>{H[i] && <CellView c={H[i]} hl={p.hl} sb={p.sb} />}</td>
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
  const A = useMemo(() => accountsAt(p.task, p.upto), [p.task, p.upto]);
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
          <section key={k} className={`tk${k === '8020' ? ' tk-wide' : ''}${isNew ? ' has-new' : ''}`} aria-label={`${k} ${accName(k)}`}>
            <header className="tk-h">
              <span>S</span>
              <span className="tk-n">
                <b>{k}</b> {accName(k)}
              </span>
              <span>H</span>
            </header>
            <div className="tk-b">
              {(['S', 'H'] as const).map((side) => (
                <div key={side} className="tk-c">
                  {(side === 'S' ? S : H).map((c, i) => (
                    <CellView key={i} c={c} hl={p.hl} sb={p.sb} />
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

/** Arbeitsbereich einer T-Konten-Aufgabe (Klausur A4). */
export function TKontoScreen({ taskId, onClose }: { taskId: string; onClose: () => void }) {
  const p = useProgress();
  const task = TASK_BY_ID[taskId];
  const st = p.a4[taskId] ?? emptyState();
  const N = task.steps.length;
  const [final, setFinal] = useState(false);
  const [sbVals, setSbVals] = useState<Record<string, string>>({});
  const [sbRes, setSbRes] = useState<Record<string, boolean> | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const accounts = useMemo(() => taskAccounts(task), [task]);
  const ref = useRef<HTMLDivElement>(null);

  const phase: 'steps' | 'sb' | 'done' = st.pos < N ? 'steps' : st.sb && !sbRes ? 'done' : 'sb';
  const posted = Math.min(N, st.pos + (final ? 1 : 0));
  // zuletzt gebuchter Schritt wird markiert (nie die Anfangsbestaende, die haben step -1)
  const hl = phase !== 'steps' ? null : final ? st.pos : st.pos > 0 ? st.pos - 1 : null;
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

  const next = () => {
    const i = st.pos;
    setFinal(false);
    a4Advance(taskId, i + 1);
    // Phase fertig? Dann gibt es XP (Genauigkeit dieser Phase).
    const ph = task.steps[i].ph;
    if (i + 1 >= N || task.steps[i + 1].ph !== ph) {
      const idx = phases(task).find((x) => x.ph === ph)!.idx;
      const s = p.a4[taskId] ?? st;
      completeLesson(null, idx.filter((j) => s.ok.includes(j)).length / idx.length, 10);
    }
  };

  const checkSB = (skip = false) => {
    const res: Record<string, boolean> = {};
    let ok = 0;
    for (const { k, v } of task.sb) {
      const u = parseNum(sbVals[k] ?? '');
      res[k] = !skip && near(u, v);
      if (res[k]) ok++;
    }
    setSbRes(res);
    a4SetSB(taskId, [ok, task.sb.length]);
    completeLesson(null, ok / task.sb.length, 10);
  };

  const restart = () => {
    a4Reset(taskId);
    setFinal(false);
    setSbVals({});
    setSbRes(null);
    setConfirmReset(false);
  };

  const phs = phases(task);
  const sbMode: SbMode | undefined = phase === 'sb' ? { vals: sbVals, set: (k, v) => setSbVals((x) => ({ ...x, [k]: v })), res: sbRes } : undefined;
  const sbOk = sbRes ? Object.values(sbRes).filter(Boolean).length : 0;

  return (
    <div className="lesson a4" ref={ref}>
      <header className="lesson-top a4-top">
        <button type="button" className="icon-btn" onClick={close} aria-label="Schließen (Fortschritt bleibt gespeichert)">
          <IconX />
        </button>
        <ProgressBar value={(posted + (st.sb ? 1 : 0)) / (N + 1)} label="Fortschritt der Aufgabe" />
      </header>

      <main className="lesson-body a4-body">
        <div className="a4-head">
          <div className="ex-head">Klausur A4 · T-Konten und Abschluss</div>
          <h1 className="a4-title">{task.t}</h1>
          <div className="a4-phases">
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
            <details className="task-ctx a4-task" open={st.pos === 0 && !final}>
              <summary className="task-l">
                <span>Aufgabe: Anfangsbestände, Geschäftsfälle, Abschlussangaben</span>
              </summary>
              <p>
                {task.ctx} Die Anfangsbestände stehen schon in den Konten.
              </p>
              <div className="a4-sub">Geschäftsfälle</div>
              <Html className="a4-gf" html={task.gf} />
              <div className="a4-sub">Abschlussangaben</div>
              <ul className="a4-abl">
                {task.abl.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </details>

            {phase === 'steps' && (
              <div className="a4-step">
                <div className="a4-step-h">
                  Schritt {st.pos + 1} von {N} · {PHASE_NAME[task.steps[st.pos].ph]}
                </div>
                <BookingExercise
                  key={`${taskId}-${st.pos}`}
                  ex={{ kind: 'bs', id: stepItem(task, st.pos).id, item: stepItem(task, st.pos) }}
                  bank={p.settings.bank}
                  bankAccounts={accounts}
                  onFirst={(ok, cat) => a4First(taskId, st.pos, ok, cat)}
                  onFinal={() => setFinal(true)}
                  onNext={next}
                />
              </div>
            )}

            {phase === 'sb' && (
              <div className="a4-step">
                <div className="a4-step-h">Letzter Schritt · Schlussbestände</div>
                <p className="q-text">Schließ die Bestandskonten ab: Trag in jedes Bestandskonto den Saldo ein, der ins Schlussbilanzkonto (SBK) geht.</p>
                <div className="ask">Saldo = größere Seite minus kleinere Seite. Aktivkonten: Saldo im Haben, Passivkonten: im Soll.</div>
                {sbRes && (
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
                <div className="a4-step-h">Aufgabe abgeschlossen</div>
                <div className={`rbox rbox-${st.sb[0] === st.sb[1] && st.bad.length === 0 ? 'ok' : 'warn'}`}>
                  <div className="rbox-t">
                    {st.ok.length} von {N} Buchungen auf Anhieb richtig · {st.sb[0]} von {st.sb[1]} Schlussbeständen
                  </div>
                  <p className="rbox-p">Gewinn laut GuV: {eur(task.gew)} €. Die Lösung mit allen Schlussbeständen siehst du in den Konten.</p>
                </div>
                <div className="a4-actions">
                  <Btn variant="ghost" onClick={() => setConfirmReset(true)}>
                    Von vorn beginnen
                  </Btn>
                </div>
              </div>
            )}
          </div>

          <aside className="a4-acc" aria-label="Konten">
            <div className="a4-acc-h">
              <h2>Konten</h2>
              <ViewSwitch value={view} />
            </div>
            <AccountsView task={task} upto={posted} hl={hl} view={view} sb={sbMode} showSB={phase === 'done'} />
          </aside>
        </div>

        {phase !== 'done' && st.pos > 0 && (
          <div className="a4-reset">
            <Btn variant="plain" small onClick={() => setConfirmReset(true)}>
              Aufgabe von vorn beginnen
            </Btn>
          </div>
        )}
      </main>

      {phase === 'sb' && (
        <Footer
          status={sbRes ? (sbOk === task.sb.length ? 'ok' : 'bad') : 'idle'}
          title={sbRes ? (sbOk === task.sb.length ? 'Alles richtig!' : 'Nicht ganz') : undefined}
          sub={sbRes ? `${sbOk} von ${task.sb.length} Schlussbeständen` : undefined}
          primary={sbRes ? { label: 'Fertig', onClick: () => setSbRes(null) } : { label: 'Prüfen', onClick: () => checkSB() }}
          secondary={sbRes ? [] : [{ label: 'Lösung', onClick: () => checkSB(true) }]}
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
          <p className="modal-s">Alle Buchungen dieser Aufgabe werden zurückgesetzt. Deine XP und die anderen Aufgaben bleiben.</p>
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
