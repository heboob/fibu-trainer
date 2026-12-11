import { useEffect, useMemo, useRef, useState } from 'react';
import { SIDE } from '../domain/accounts';
import { nm } from '../domain/content';
import { dhbwGrade } from '../domain/dhbw';
import { EXAM_BY_ID, EXAM_DEFS, EXAM_MINUTES, a4Solution, afaPlan, examMax, isAnswered, scoreExam, type Answer, type ExamItem, type Graded } from '../domain/exam';
import { eur, parseNum } from '../domain/format';
import { GFN, GF_KEYS } from '../domain/grundfall';
import { TASK_BY_ID, taskAccounts } from '../domain/tkonto';
import type { Row, Side } from '../domain/types';
import { examAnswer, examDiscard, examSelfRate, examStart, examSubmit, useProgress, type ExamRun } from '../store/progress';
import { Btn, CheckList, Html, Modal, ProgressBar, SolutionTable, TaskText } from './common';
import { BookingEditor, emptyRows, formatAmount, type Rows } from './exercises/BookingEditor';
import { IconClock, IconX } from './icons';
import { AccountsView, OpeningTable, ViewSwitch, type PostEntry, type PostMode } from './TKonto';

const DURATION = EXAM_MINUTES * 60 * 1000;
const p1 = (x: number) => String(Math.round(x * 10) / 10).replace('.', ',');
const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};
const dateText = (ts: number) => new Date(ts).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });

/** Reiter "Klausuren": Auswahl, laufende Klausur, Ergebnisse. */
export function KlausurenScreen({ onOpen }: { onOpen: () => void }) {
  const p = useProgress();
  const run = p.examRun;
  const [confirm, setConfirm] = useState<string | null>(null);
  const running = run && !run.end ? run : null;
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [running]);

  const start = (id: string) => {
    if (running) return setConfirm(id);
    examStart(id);
    onOpen();
  };

  const results = [...p.exams].reverse();

  return (
    <div className="page">
      <h1 className="page-title">Klausuren</h1>
      <p className="page-sub">60 Minuten, keine Rückmeldung bis zur Abgabe – wie in der echten Klausur. Bewertet wird nach der DHBW-Notenskala (Studienbereich Wirtschaft).</p>

      {running && (
        <button type="button" className="card card-link exam-running" onClick={onOpen}>
          <span className="hero-ico">
            <IconClock size={26} />
          </span>
          <span className="hero-txt">
            <span className="hero-l">
              <b>{EXAM_BY_ID[running.def].t} läuft</b>
            </span>
            <span className="hero-s">Noch {mmss(DURATION - (now - running.start))} Minuten · weiter bearbeiten</span>
          </span>
        </button>
      )}

      {EXAM_DEFS.map((d) => {
        const last = [...p.exams].reverse().find((e) => e.def === d.id);
        return (
          <div key={d.id} className={`card exam-card${d.random ? ' is-random' : ''}`}>
            <div className="exam-h">
              <div>
                <div className="exam-kicker">{d.random ? 'Jedes Mal neu gemischt' : 'Original'}</div>
                <h2 className="exam-t">{d.t}</h2>
              </div>
              {last && <GradeChip grade={last.grade} />}
            </div>
            <p className="exam-d">{d.d}</p>
            <table className="exam-parts">
              <tbody>
                {d.parts.map((pt) => (
                  <tr key={pt.k}>
                    <td>
                      <b>{pt.k}</b>
                    </td>
                    <td>{pt.t}</td>
                    <td>{pt.p} P.</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="exam-foot">
              <span className="muted small">
                {examMax(d)} Punkte · {EXAM_MINUTES} Minuten
                {last ? ` · zuletzt ${p1(last.pts)} P.` : ''}
              </span>
              <Btn onClick={() => start(d.id)}>{d.random ? 'Neue Klausur' : 'Starten'}</Btn>
            </div>
          </div>
        );
      })}

      <h2 className="sec-title">Deine Ergebnisse</h2>
      {results.length ? (
        <div className="card">
          <ul className="exam-hist">
            {results.map((e) => (
              <li key={e.ts}>
                <span>
                  <b>{EXAM_BY_ID[e.def]?.t ?? e.def}</b>
                  <small>
                    {dateText(e.ts)} · {p1(e.pts)} von {e.max} Punkten · {parseFloat(e.grade.replace(',', '.')) <= 4 ? 'bestanden' : 'nicht bestanden'}
                  </small>
                </span>
                <GradeChip grade={e.grade} />
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="muted">Noch keine Klausur abgegeben.</p>
      )}
      <p className="muted small dhbw-note">
        Notenskala: landesweite Punkte- und Notentabelle der DHBW, Studienbereich Wirtschaft (Stand 05.07.2022). 50 % der Punkte = 4,0, volle Punktzahl = 1,0, dazwischen in 0,1-Schritten. Unter 50 % nicht bestanden.
      </p>

      {confirm && (
        <Modal onClose={() => setConfirm(null)}>
          <h3 className="modal-t">Laufende Klausur verwerfen?</h3>
          <p className="modal-s">Du hast noch eine Klausur offen. Wenn du eine neue startest, wird die laufende ohne Bewertung beendet.</p>
          <div className="modal-a">
            <Btn variant="ghost" block onClick={() => setConfirm(null)} autoFocus>
              Abbrechen
            </Btn>
            <Btn
              block
              onClick={() => {
                const id = confirm;
                setConfirm(null);
                examStart(id);
                onOpen();
              }}
            >
              Neue Klausur starten
            </Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

function GradeChip({ grade }: { grade: string }) {
  const passed = parseFloat(grade.replace(',', '.')) <= 4;
  return <span className={`grade-chip${passed ? ' is-pass' : ' is-fail'}`}>Note {grade}</span>;
}

// ---------- Klausur bearbeiten ----------

export function ExamScreen({ onClose }: { onClose: () => void }) {
  const p = useProgress();
  const run = p.examRun;
  const [pos, setPos] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [confirm, setConfirm] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  // Zurueck-Taste schliesst (Klausur bleibt gespeichert, Zeit laeuft weiter)
  useEffect(() => {
    if (!history.state?.exam) history.pushState({ exam: true }, '');
    const onPop = () => closeRef.current();
    window.addEventListener('popstate', onPop);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('popstate', onPop);
      document.body.style.overflow = prev;
    };
  }, []);

  const left = run && !run.end ? DURATION - (now - run.start) : 0;
  useEffect(() => {
    if (!run || run.end) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [run]);
  // Zeit abgelaufen -> automatisch abgeben
  useEffect(() => {
    if (run && !run.end && left <= 0) examSubmit();
  }, [run, left]);

  useEffect(() => {
    ref.current?.scrollTo({ top: 0, behavior: 'instant' });
  }, [pos]);

  const close = () => {
    if (history.state?.exam) history.back();
    else onClose();
  };

  if (!run) {
    return (
      <div className="lesson">
        <main className="lesson-body">
          <p>Keine Klausur geöffnet.</p>
          <Btn onClick={close}>Zurück</Btn>
        </main>
      </div>
    );
  }

  if (run.end) return <ExamResultView run={run} onClose={close} scrollRef={ref} />;

  const def = EXAM_BY_ID[run.def];
  const item = run.items[pos];
  const answered = run.items.filter((_, i) => isAnswered(run.ans[i])).length;
  const partItems = run.items.map((x, i) => ({ x, i })).filter(({ x }) => x.part === item.part);
  const inPart = partItems.findIndex(({ i }) => i === pos) + 1;

  return (
    <div className="lesson exam" ref={ref}>
      <header className="lesson-top exam-top">
        <button type="button" className="icon-btn" onClick={close} aria-label="Schließen – die Klausur bleibt offen, die Zeit läuft weiter">
          <IconX />
        </button>
        <ProgressBar value={answered / run.items.length} label="Beantwortet" />
        <span className={`exam-timer${left < 5 * 60000 ? ' is-low' : ''}`} aria-label="Verbleibende Zeit">
          <IconClock size={18} /> {mmss(left)}
        </span>
      </header>

      <main className={`lesson-body exam-body${item.kind === 'a4' ? ' is-wide' : ''}`}>
        <div className="exam-nav" role="tablist" aria-label="Aufgaben">
          {def.parts.map((pt) => {
            const idx = run.items.map((x, i) => ({ x, i })).filter(({ x }) => x.part === pt.k);
            const a = idx.filter(({ i }) => isAnswered(run.ans[i])).length;
            return (
              <button key={pt.k} type="button" role="tab" aria-selected={pt.k === item.part} className={`exam-tab${pt.k === item.part ? ' is-on' : ''}`} onClick={() => setPos(idx[0].i)}>
                <b>{pt.k}</b> {a}/{idx.length}
              </button>
            );
          })}
        </div>

        <div className="exam-item-h">
          <span className="a4-step-h">
            {item.part} · {def.parts.find((x) => x.k === item.part)?.t}
            {partItems.length > 1 ? ` · ${inPart} von ${partItems.length}` : ''}
          </span>
          <span className="exam-pts">{p1(item.p)} P.</span>
        </div>

        <ItemEditor key={pos} item={item} ans={run.ans[pos]} onAnswer={(a) => examAnswer(pos, a)} />
      </main>

      <footer className="foot foot-idle">
        <div className="foot-in exam-foot-in">
          <Btn variant="ghost" disabled={pos === 0} onClick={() => setPos(pos - 1)}>
            Zurück
          </Btn>
          <Btn variant="ghost" onClick={() => setConfirm(true)}>
            Abgeben
          </Btn>
          <Btn className="foot-main" onClick={() => (pos < run.items.length - 1 ? setPos(pos + 1) : setConfirm(true))}>
            {pos < run.items.length - 1 ? 'Weiter' : 'Zur Abgabe'}
          </Btn>
        </div>
      </footer>

      {confirm && (
        <Modal onClose={() => setConfirm(false)}>
          <h3 className="modal-t">Klausur abgeben?</h3>
          <p className="modal-s">
            {run.items.length - answered ? `Noch ${run.items.length - answered} von ${run.items.length} Aufgaben ohne Antwort.` : 'Alle Aufgaben bearbeitet.'} Verbleibende Zeit: {mmss(left)}.
          </p>
          <div className="modal-a">
            <Btn
              block
              onClick={() => {
                setConfirm(false);
                examSubmit();
              }}
            >
              Jetzt abgeben
            </Btn>
            <Btn variant="ghost" block onClick={() => setConfirm(false)} autoFocus>
              Weiter bearbeiten
            </Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

/** Eingabe fuer eine Klausuraufgabe (ohne Rueckmeldung). */
function ItemEditor({ item, ans, onAnswer }: { item: ExamItem; ans: Answer | undefined; onAnswer: (a: Answer) => void }) {
  if (item.kind === 'gfc') {
    const v = ans?.kind === 'gfc' ? ans.v : null;
    return (
      <div className="ex">
        <TaskText className="q-text" text={item.q} />
        <div className="ask">Welche Art der Bilanzveränderung liegt vor?</div>
        <div className="opts opts-grid" role="radiogroup">
          {GF_KEYS.map((g, n) => (
            <button key={g} type="button" role="radio" aria-checked={v === g} className={`opt${v === g ? ' is-sel' : ''}`} onClick={() => onAnswer({ kind: 'gfc', v: g })}>
              <span className="opt-n" aria-hidden="true">{n + 1}</span>
              <span className="opt-l">{GFN[g]}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }
  if (item.kind === 'open') {
    const text = ans?.kind === 'open' ? ans.text : '';
    return (
      <div className="ex">
        <TaskText className="q-text" text={item.q} />
        <textarea className="otx" rows={8} value={text} onChange={(e) => onAnswer({ kind: 'open', text: e.target.value })} placeholder="Antwort in Stichpunkten – wie in der Klausur" />
        <div className="ask">Nach der Abgabe vergleichst du mit der Musterlösung und bewertest dich selbst.</div>
      </div>
    );
  }
  if (item.kind === 'num') {
    const v = ans?.kind === 'num' ? ans.v : '';
    return (
      <div className="ex">
        <TaskText className="q-text" text={item.q} />
        <label className="num">
          <input className="num-i" inputMode="decimal" autoComplete="off" placeholder="0" value={v} onChange={(e) => onAnswer({ kind: 'num', v: formatAmount(e.target.value) })} aria-label="Ergebnis" />
          <span className="num-u">€</span>
        </label>
        <div className="ask">Den Rechenweg schreibst du in der Klausur dazu – hier zählt das Ergebnis.</div>
      </div>
    );
  }
  if (item.kind === 'bs') return <BsEditor item={item} ans={ans} onAnswer={onAnswer} />;
  if (item.kind === 'afa') return <AfaEditor item={item} ans={ans} onAnswer={onAnswer} />;
  return <A4Editor item={item} ans={ans} onAnswer={onAnswer} />;
}

function BsEditor({ item, ans, onAnswer }: { item: ExamItem; ans: Answer | undefined; onAnswer: (a: Answer) => void }) {
  const a = ans?.kind === 'bs' ? ans : null;
  const rows: Rows = a ? { S: a.S.length ? a.S : emptyRows(2).S, H: a.H.length ? a.H : emptyRows(2).H } : emptyRows(2);
  const none = !!a?.none;
  return (
    <div className="ex">
      {item.ctx && (
        <details className="task-ctx" open>
          <summary className="task-l">
            <span>Ausgangslage</span>
          </summary>
          <TaskText text={item.ctx} />
        </details>
      )}
      <TaskText className="q-text" text={item.q} />
      <BookingEditor rows={rows} onChange={(r) => onAnswer({ kind: 'bs', S: r.S, H: r.H, none: false })} locked={none} />
      <button type="button" className={`bk-none${none ? ' is-on' : ''}`} onClick={() => onAnswer({ kind: 'bs', S: rows.S, H: rows.H, none: !none })} aria-pressed={none}>
        {none ? 'Ausgewählt: Hier wird (noch) nichts gebucht' : 'Hier wird (noch) nichts gebucht'}
      </button>
    </div>
  );
}

function AfaEditor({ item, ans, onAnswer }: { item: ExamItem; ans: Answer | undefined; onAnswer: (a: Answer) => void }) {
  const a = ans?.kind === 'afa' ? ans : { kind: 'afa' as const, X: '', rows: Array.from({ length: 10 }, (): [string, string] => ['', '']) };
  const set = (i: number, c: 0 | 1, v: string) => onAnswer({ ...a, rows: a.rows.map((r, j) => (j === i ? (c === 0 ? [v, r[1]] : [r[0], v]) : r)) as [string, string][] });
  return (
    <div className="ex">
      <TaskText className="q-text" text={item.q} />
      <label className="num afa-x">
        <span className="num-u">X =</span>
        <input className="num-i" inputMode="decimal" placeholder="Anschaffungskosten" value={a.X} onChange={(e) => onAnswer({ ...a, X: formatAmount(e.target.value) })} aria-label="Anschaffungskosten X" />
        <span className="num-u">€</span>
      </label>
      <div className="ask">Für X kannst du einen beliebigen Betrag wählen (in der Klausur: deine Matrikelnummer).</div>
      <table className="ktab afa-tab">
        <thead>
          <tr>
            <th>Jahr</th>
            <th>Abschreibung (€)</th>
            <th>Restwert (€)</th>
          </tr>
        </thead>
        <tbody>
          {a.rows.map((r, i) => (
            <tr key={i}>
              <th scope="row">{i + 1}</th>
              {[0, 1].map((c) => (
                <td key={c}>
                  <input className="afa-in" inputMode="decimal" value={r[c]} onChange={(e) => set(i, c as 0 | 1, formatAmount(e.target.value))} aria-label={`${c === 0 ? 'Abschreibung' : 'Restwert'} Jahr ${i + 1}`} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function A4Editor({ item, ans, onAnswer }: { item: ExamItem; ans: Answer | undefined; onAnswer: (a: Answer) => void }) {
  const p = useProgress();
  const task = TASK_BY_ID[item.task!];
  const entries = ans?.kind === 'a4' ? ans.entries : [];
  const [focusId, setFocusId] = useState<number | null>(null);
  const post: PostMode = {
    entries: entries.map((e, i): PostEntry => ({ id: i, k: e.k, side: e.side, amt: e.amt, label: '', lbl: e.l ?? '' })),
    marks: {},
    focusId,
    add: (k, side) => {
      onAnswer({ kind: 'a4', entries: [...entries, { k, side, amt: '' }] });
      setFocusId(entries.length);
    },
    set: (id, amt) => onAnswer({ kind: 'a4', entries: entries.map((e, i) => (i === id ? { ...e, amt } : e)) }),
    setLbl: (id, l) => onAnswer({ kind: 'a4', entries: entries.map((e, i) => (i === id ? { ...e, l } : e)) }),
    accounts: taskAccounts(task),
    remove: (id) => onAnswer({ kind: 'a4', entries: entries.filter((_, i) => i !== id) }),
  };
  return (
    <div className="ex exam-a4">
      <div className="exam-a4-task">
      <p className="q-text">
        Tragen Sie die Anfangsbestände in die Konten ein, buchen Sie die Geschäftsfälle, schließen Sie Unterkonten, Erfolgs- und Bestandskonten ab (Saldo als Eintrag „SBK“ auf der kleineren Seite) und ermitteln Sie den Jahreserfolg über die GuV.
      </p>
      <details className="task-ctx" open>
        <summary className="task-l">
          <span>Aufgabe: {task.t}</span>
        </summary>
        <p className="a4-ctx-p">{task.ctx}</p>
        <div className="a4-sub">Anfangsbestände</div>
        <OpeningTable task={task} />
        <div className="a4-sub">Geschäftsfälle</div>
        <Html className="a4-gf" html={task.gf} />
        <div className="a4-sub">Abschlussangaben</div>
        <ul className="a4-abl">
          {task.abl.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </details>
      </div>
      <div className="exam-a4-acc">
        <div className="a4-acc-h exam-acc-h">
          <h2>Konten</h2>
          <ViewSwitch value={p.settings.tview} />
        </div>
        <AccountsView task={task} upto={0} withAB={false} hl={null} view={p.settings.tview} post={post} />
      </div>
    </div>
  );
}

// ---------- Auswertung ----------

function ExamResultView({ run, onClose, scrollRef }: { run: ExamRun; onClose: () => void; scrollRef: React.RefObject<HTMLDivElement | null> }) {
  const def = EXAM_BY_ID[run.def];
  const s = useMemo(() => scoreExam(run.def, run.items, run.ans), [run]);
  const g = dhbwGrade(s.pts, s.max);
  const mins = Math.min(EXAM_MINUTES, Math.ceil((run.end! - run.start) / 60000));
  return (
    <div className="lesson exam" ref={scrollRef}>
      <header className="lesson-top">
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Schließen">
          <IconX />
        </button>
        <span className="exam-res-h">{def.t} · Auswertung</span>
      </header>
      <main className="lesson-body exam-body">
        <div className={`rbox rbox-${g.passed ? 'ok' : 'bad'} exam-score`}>
          <div className="exam-score-n">Note {g.text}</div>
          <div className="rbox-t">
            {p1(s.pts)} von {s.max} Punkten · {g.passed ? 'bestanden' : 'nicht bestanden'}
          </div>
          <p className="rbox-p">Bearbeitungszeit {mins} {mins === 1 ? 'Minute' : 'Minuten'}. Bewertet nach der DHBW-Notenskala (Studienbereich Wirtschaft). Die Klausur zählt nur mit ihrer Note – Fehler daraus kommen nicht in „Wiederholen“.</p>
        </div>
        {s.pending > 0 && (
          <div className="rbox rbox-warn exam-pending">
            <div className="rbox-t">Noch {s.pending} offene {s.pending === 1 ? 'Frage' : 'Fragen'} selbst bewerten</div>
            <p className="rbox-p">Offene Antworten kann die App nicht automatisch korrigieren. Vergleich unten mit der Musterlösung und vergib die Punkte – Gesamtpunktzahl und Note passen sich an.</p>
          </div>
        )}
        <table className="ktab exam-sum">
          <thead>
            <tr>
              <th>Aufgabe</th>
              <th>Punkte</th>
            </tr>
          </thead>
          <tbody>
            {def.parts.map((pt) => (
              <tr key={pt.k}>
                <th scope="row" className="ktab-k">
                  <b>{pt.k}</b> {pt.t}
                </th>
                <td className="ktab-v">
                  <b>{p1(s.parts[pt.k][0])}</b> / {pt.p}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <h2 className="sec-title">Aufgaben im Einzelnen</h2>
        {run.items.map((x, i) => (
          <ResultItem key={i} i={i} x={x} a={run.ans[i]} g={s.items[i]} />
        ))}
      </main>
      <footer className="foot foot-idle">
        <div className="foot-in">
          <Btn
            variant="ghost"
            onClick={() => {
              examDiscard();
              onClose();
            }}
          >
            Schließen
          </Btn>
          <Btn
            className="foot-main"
            onClick={() => {
              examStart(run.def);
            }}
          >
            {def.random ? 'Neue Zufallsklausur' : 'Nochmal schreiben'}
          </Btn>
        </div>
      </footer>
    </div>
  );
}

function ResultItem({ i, x, a, g }: { i: number; x: ExamItem; a: Answer | undefined; g: Graded }) {
  const tone = g.pending ? 'open' : g.ok ? 'ok' : g.pts > 0 ? 'warn' : 'bad';
  const title = x.kind === 'a4' ? `T-Konten: ${x.q}` : x.kind === 'afa' ? 'Abschreibungsplan' : x.q;
  return (
    <details className={`exr exr-${tone}`} open={!!g.pending}>
      <summary>
        <span className={`exr-pts exr-pts-${tone}`}>{g.pending ? '?' : p1(g.pts)} / {p1(x.p)}</span>
        <span className="exr-t">
          {x.part} · {title.length > 110 ? title.slice(0, 110) + '…' : title}
        </span>
      </summary>
      <div className="exr-b">
        {x.kind === 'gfc' && (
          <>
            <Compare mine={a?.kind === 'gfc' && a.v ? GFN[a.v] : '–'} sol={GFN[x.gf!]} />
            {x.sol && <Html className="msol" html={x.sol} />}
          </>
        )}
        {x.kind === 'num' && (
          <>
            <Compare mine={a?.kind === 'num' && a.v ? `${a.v} €` : '–'} sol={`${eur(x.a!)} €`} />
            {x.sol && <Html className="msol" html={x.sol} />}
          </>
        )}
        {x.kind === 'open' && (
          <>
            <div className="lbl">Deine Antwort</div>
            <div className="oans">{a?.kind === 'open' && a.text.trim() ? a.text : '– nicht bearbeitet –'}</div>
            <div className="lbl">Musterlösung · {p1(x.p)} P.</div>
            <Html className="msol" html={x.sol ?? ''} />
            {a?.kind === 'open' && a.text.trim() && (
            <div className="rate">
              {([0, 1, 2] as const).map((v) => (
                <Btn key={v} variant={a?.kind === 'open' && a.self === v ? (v === 2 ? 'ok' : v === 1 ? 'warn' : 'bad') : 'ghost'} onClick={() => examSelfRate(i, v)}>
                  {v === 0 ? '0 P.' : v === 1 ? `${p1(x.p / 2)} P.` : `${p1(x.p)} P.`}
                </Btn>
              ))}
            </div>
            )}
          </>
        )}
        {x.kind === 'bs' && (
          <>
            {x.ctx && <p className="exr-ctx">{x.ctx}</p>}
            <div className="lbl">Deine Buchung</div>
            {a?.kind === 'bs' && a.none ? (
              <div className="sol sol-none">Keine Buchung</div>
            ) : a?.kind === 'bs' && [...a.S, ...a.H].some((s) => s.k) ? (
              <SolutionTable S={rowsOf(a.S)} H={rowsOf(a.H)} />
            ) : (
              <p className="muted">– nicht bearbeitet –</p>
            )}
            {!g.ok && (
              <>
                <div className="lbl">Musterlösung</div>
                <SolutionTable S={x.S ?? []} H={x.H ?? []} none={x.none} />
                {x.note && <p className="explain-sub">{x.note}</p>}
              </>
            )}
          </>
        )}
        {x.kind === 'afa' && <AfaResult a={a} />}
        {x.kind === 'a4' && g.a4 && (
          <>
            <p className="explain-sub">
              {g.a4.m} von {g.a4.n} Einträgen richtig{g.a4.extra ? `, ${g.a4.extra} falsch oder zu viel` : ''}. {TASK_BY_ID[x.task!].gew != null ? `Gewinn laut Lösung: ${eur(TASK_BY_ID[x.task!].gew!)} €.` : ''}
            </p>
            {g.a4.ff > 0 && (
              <div className="rbox rbox-ok">
                <div className="rbox-t">Folgefehler berücksichtigt</div>
                <p className="rbox-p">
                  {g.a4.ff} {g.a4.ff === 1 ? 'Buchungssatz' : 'Buchungssätze'} aus A3 {g.a4.ff === 1 ? 'war' : 'waren'} falsch, aber du hast {g.a4.ff === 1 ? 'ihn' : 'sie'} richtig in die T-Konten übertragen – das zählt hier als richtig.
                </p>
              </div>
            )}
            {(g.a4.wrong.length > 0 || (g.a4.missing.length > 0 && g.a4.missing.length <= 12)) && (
              <CheckList
                items={[
                  ...g.a4.wrong.map((e) => ({ st: 'bad' as const, label: 'Falsch', title: nm(e.k), side: SIDE[e.side], amount: `${eur(e.v)} €`, text: '' })),
                  ...(g.a4.missing.length <= 12
                    ? g.a4.missing.map((e) => ({ st: 'warn' as const, label: 'Fehlt', title: nm(e.k), side: SIDE[e.side], amount: `${eur(e.v)} €`, text: e.sbk ? 'Schlussbestand (SBK)' : '' }))
                    : []),
                ]}
              />
            )}
            {g.a4.missing.length > 12 && (
              <div className="rbox rbox-warn">
                <div className="rbox-t">{g.a4.missing.length} Einträge fehlen</div>
                <p className="rbox-p">Vergleich deine Konten mit der Musterlösung unten.</p>
              </div>
            )}
            <div className="lbl">Musterlösung in den Konten</div>
            <SolutionAccounts taskId={x.task!} />
          </>
        )}
      </div>
    </details>
  );
}

function SolutionAccounts({ taskId }: { taskId: string }) {
  const p = useProgress();
  const t = TASK_BY_ID[taskId];
  return (
    <>
      <div className="a4-acc-h">
        <span />
        <ViewSwitch value={p.settings.tview} />
      </div>
      <AccountsView task={t} upto={t.steps.length} withAB hl={null} view={p.settings.tview} showSB />
      <p className="muted small">{a4Solution(taskId).length} Einträge insgesamt (Anfangsbestände, Buchungen, Schlussbestände).</p>
    </>
  );
}

function AfaResult({ a }: { a: Answer | undefined }) {
  const X = a?.kind === 'afa' ? parseNum(a.X) : NaN;
  if (Number.isNaN(X) || X <= 0) return <p className="muted">Kein Betrag X eingetragen – ohne X lässt sich der Plan nicht prüfen.</p>;
  const plan = afaPlan(X);
  return (
    <>
      <p className="explain-sub">Degressiv 25 % vom Restwert (2,5 × linear, höchstens 25 %), ab Jahr 7 linear: Restwert ÷ 4 Restjahre – ab da ist linear höher. X = {eur(X)} €.</p>
      <table className="ktab afa-tab">
        <thead>
          <tr>
            <th>Jahr</th>
            <th>Abschreibung</th>
            <th>Restwert</th>
          </tr>
        </thead>
        <tbody>
          {plan.map((r, i) => {
            const u = a?.kind === 'afa' ? a.rows[i] : ['', ''];
            const okA = Math.abs(parseNum(u[0]) - r.a) <= 1;
            const okR = Math.abs(parseNum(u[1]) - r.rw) <= 1;
            return (
              <tr key={i}>
                <th scope="row">{i + 1}</th>
                <td className={okA ? 'afa-ok' : 'afa-bad'}>
                  {eur(r.a)}
                  {!okA && <small>du: {u[0] || '–'}</small>}
                </td>
                <td className={okR ? 'afa-ok' : 'afa-bad'}>
                  {eur(r.rw)}
                  {!okR && <small>du: {u[1] || '–'}</small>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}

function Compare({ mine, sol }: { mine: string; sol: string }) {
  return (
    <div className="cmp">
      <div>
        <div className="lbl">Deine Antwort</div>
        {mine}
      </div>
      <div>
        <div className="lbl">Lösung</div>
        {sol}
      </div>
    </div>
  );
}

const rowsOf = (l: { k: string | null; amt: string }[]): Row[] => l.filter((s) => s.k).map((s) => [s.k!, parseNum(s.amt)]);

export type { Side };
