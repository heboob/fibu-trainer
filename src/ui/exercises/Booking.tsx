import { useRef, useState } from 'react';
import { SIDE, why } from '../../domain/accounts';
import { checkBooking, hintLines, type BookingResult, type CheckedRow, type HintLine } from '../../domain/booking';
import { nm } from '../../domain/content';
import { eur } from '../../domain/format';
import type { GenItem } from '../../domain/generate';
import type { Item, Row, Side } from '../../domain/types';
import type { Exercise } from '../../engine/exercise';
import { CheckList, Footer, Note, ResultBox, Reveal, SolutionTable, TaskText } from '../common';
import { BookingEditor, collectRows, emptyRows, type Mark, type Rows } from './BookingEditor';
import type { ExProps } from './types';

const isGen = (it: Item | GenItem): it is GenItem => 'gen' in it && it.gen === true;

export function BookingExercise({ ex, ctxSeen, onFirst, onFinal, onNext }: ExProps<Extract<Exercise, { kind: 'bs' }>>) {
  const item = ex.item;
  const gen = isGen(item);
  const nRows = item.rows ?? (gen ? (item.ust ? 2 : 1) : 2);
  const [rows, setRows] = useState<Rows>(() => emptyRows(nRows));
  const [tries, setTries] = useState(0);
  const [warn, setWarn] = useState<string | null>(null);
  const [hint, setHint] = useState<{ msg: string; lines: HintLine[]; none?: boolean } | null>(null);
  const [marks, setMarks] = useState<Record<string, Mark>>({});
  const [final, setFinal] = useState<{ res: BookingResult | null; ok: boolean; firstOk: boolean; skip: boolean } | null>(null);
  const hintRef = useRef<HTMLDivElement>(null);
  const locked = !!final;

  const edit = (r: Rows) => {
    setRows(r);
    setMarks({});
    setWarn(null);
  };

  const markFrom = (list: { ui?: { side: Side; i: number }; st: string }[]) => {
    const m: Record<string, Mark> = {};
    for (const r of list) if (r.ui) m[`${r.ui.side}${r.ui.i}`] = r.st === 'ok' ? 'ok' : r.st === 'warn' ? 'warn' : 'bad';
    setMarks(m);
  };

  const finish = (res: BookingResult | null, ok: boolean, skip = false) => {
    setFinal({ res, ok, firstOk: ok && tries === 0, skip });
    setHint(null);
    if (res && !skip) markFrom(res.rows);
    else setMarks({});
    onFinal(ok);
    if (!ok) navigator.vibrate?.(40);
  };

  const check = (none = false) => {
    if (locked) return;
    let uS: Row[] = [];
    let uH: Row[] = [];
    if (!none) {
      const s = collectRows(rows.S);
      const h = collectRows(rows.H);
      if (typeof s === 'string' || typeof h === 'string') return setWarn(typeof s === 'string' ? s : (h as string));
      if (!s.length && !h.length) return setWarn(gen ? 'Trag Konten und Beträge für Soll und Haben ein.' : 'Trag Konten und Beträge für Soll und Haben ein – oder wähl „Hier wird nichts gebucht“.');
      uS = s;
      uH = h;
    }
    const res = checkBooking(item, uS, uH, none);
    if (tries === 0) onFirst(res.ok, res.ok ? undefined : res.cat);
    if (!res.ok && tries === 0) {
      setTries(1);
      navigator.vibrate?.(40);
      if (none) setHint({ msg: 'Hier ist eine Buchung nötig.', lines: [], none: true });
      else if (item.none) setHint({ msg: 'Hier wird (noch) nichts gebucht.', lines: [], none: true });
      else {
        const lines = hintLines(item, res.rows);
        setHint({ msg: res.msg, lines });
        markFrom(lines);
      }
      setTimeout(() => hintRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 30);
      return;
    }
    finish(res, res.ok);
  };

  const skip = () => {
    if (tries === 0) onFirst(false, 'Lösung angesehen');
    finish(null, false, true);
  };

  return (
    <>
      <div className="ex">
        <div className="ex-head">Buchungssatz{item.src && !gen ? ` · ${item.src.split(' · ')[0]}` : gen ? ' · Zufallsaufgabe' : ''}</div>
        {item.ctx && (
          <details className="task-ctx" open={!ctxSeen}>
            <summary className="task-l">
              <span>Ausgangslage{ctxSeen ? ' – wie in der Aufgabe davor' : ''}</span>
            </summary>
            <TaskText text={item.ctx} />
          </details>
        )}
        <TaskText className="q-text" text={item.q} />
        {item.ask && <div className="ask">{item.ask}</div>}

        <BookingEditor rows={rows} onChange={edit} marks={marks} locked={locked} />
        {!gen && !locked && (
          <button type="button" className="bk-none" onClick={() => check(true)}>
            Hier wird (noch) nichts gebucht
          </button>
        )}

        {warn && (
          <div className="fb-block" role="status">
            <ResultBox tone="warn">
              <div className="rbox-t">{warn}</div>
            </ResultBox>
          </div>
        )}

        {hint && (
          <div className="fb-block" ref={hintRef} role="status">
            <ResultBox tone="bad">
              <div className="rbox-t">{hint.msg || 'Noch nicht ganz.'}</div>
              {hint.none && (
                <p className="rbox-p">
                  {hint.msg.startsWith('Hier ist')
                    ? 'Überleg, was laut Aufgabe schon passiert ist: Fließt Geld, entsteht Aufwand oder Ertrag, ändert sich ein Bestand?'
                    : 'Lies genau, ob bis zum Stichtag schon etwas passiert ist.'}
                </p>
              )}
            </ResultBox>
            {!hint.none && (
              <CheckList
                items={hint.lines.map((l) =>
                  l.st === 'miss'
                    ? { st: 'bad', label: 'Fehlt', title: 'Noch ein Konto', side: SIDE[l.side], text: l.t }
                    : { st: l.st, title: nm(l.k!), side: SIDE[l.side], text: l.st === 'ok' ? '' : l.t },
                )}
              />
            )}
            <p className="fb-x">Korrigier deine Buchung und prüf nochmal.</p>
          </div>
        )}

        {final && <BookingExplain item={item} final={final} />}
      </div>
      <Footer
        status={final ? (final.ok ? (final.firstOk ? 'ok' : 'okTip') : final.skip ? 'skip' : 'bad') : 'idle'}
        title={final ? (final.ok ? (final.firstOk ? 'Richtig!' : 'Richtig mit Tipp') : final.skip ? 'Lösung' : 'Nicht ganz') : undefined}
        sub={final ? footSub(item, final) : undefined}
        primary={final ? { label: 'Weiter', onClick: onNext } : { label: tries ? 'Nochmal prüfen' : 'Prüfen', onClick: () => check(false) }}
        secondary={final ? [] : [{ label: 'Lösung', onClick: skip }]}
      />
    </>
  );
}

function footSub(item: Item, f: { res: BookingResult | null; ok: boolean; skip: boolean }): string {
  const n = item.S.length + item.H.length;
  if (f.skip) return 'Schau dir an, wie es geht – die Aufgabe kommt gleich nochmal.';
  if (item.none) return f.ok ? 'Richtig erkannt: Hier wird nichts gebucht.' : 'Hier wird noch nichts gebucht.';
  if (f.ok) return n > 2 ? `Alle ${n} Positionen stimmen.` : 'Konten, Seiten und Beträge stimmen.';
  if (!f.res) return '';
  if (f.res.msg === 'Hier ist eine Buchung nötig.') return 'Bis zum Stichtag ist schon etwas passiert, das gebucht werden muss.';
  const g = f.res.rows.filter((r) => r.st === 'ok' && !r.extra).length;
  return `${f.res.msg} ${g} von ${n} Positionen richtig.`;
}

function BookingExplain({ item, final }: { item: Item | GenItem; final: { res: BookingResult | null; ok: boolean; skip: boolean } }) {
  const gen = isGen(item);
  const rows: CheckedRow[] =
    final.res && !final.skip && final.res.rows.length
      ? final.res.rows
      : [
          ...item.S.map(([k, a]) => ({ st: 'ok' as const, k, side: 'S' as Side, a, c: '' })),
          ...item.H.map(([k, a]) => ({ st: 'ok' as const, k, side: 'H' as Side, a, c: '' })),
        ].map((r) => ({ ...r, c: why(r.k, r.side) }));
  const asSolution = final.skip || !final.res?.rows.length;
  // Bei "Lösung" zeigen die Kaesten schon die Loesung – Tabelle nur, wenn man selbst gebucht hat.
  const showSolution = !final.ok && (!asSolution || !!item.none);

  return (
    <Reveal className="explain">
      {!item.none && (
        <>
          <div className="lbl">{final.ok ? 'Warum das stimmt' : asSolution ? 'So geht’s' : 'Deine Buchung, Zeile für Zeile'}</div>
          <CheckList
            items={rows.map((r) => ({
              st: r.st,
              label: asSolution ? 'Lösung' : r.extra ? 'Gehört nicht hierher' : undefined,
              title: nm(r.k),
              side: SIDE[r.side],
              amount: r.extra ? <s>{eur(r.a)} €</s> : `${eur(r.a)} €`,
              text: r.c,
            }))}
          />
        </>
      )}
      {item.none && (
        <ResultBox tone={final.ok ? 'ok' : 'bad'}>
          <div className="rbox-t">{final.ok ? 'Richtig erkannt: Hier wird nichts gebucht.' : 'Hier wird (noch) nichts gebucht.'}</div>
        </ResultBox>
      )}
      {showSolution && (
        <>
          <div className="lbl">Musterlösung</div>
          <SolutionTable S={item.S} H={item.H} none={!!item.none} />
        </>
      )}
      {gen && item.ust && <UstCalc item={item} />}
      {!gen && item.note && <Note title="Hinweis zur Aufgabe">{item.note}</Note>}
      {gen && !final.ok && <Note title="Merksatz">{item.hint}</Note>}
      {gen && final.ok && <p className="explain-sub">{item.hint}</p>}
      {!gen && <div className="src">Quelle: {item.src}</div>}
    </Reveal>
  );
}

function UstCalc({ item }: { item: GenItem }) {
  const net = ([...item.S, ...item.H].find((r) => ['2000', '2020', '0700', '0800', '0840', '5000'].includes(r[0])) ?? ['', 0])[1];
  return (
    <Note title="Rechnung">
      netto {eur(net)} € × 19 % = {eur(net * 0.19)} € Steuer · brutto {eur(net * 1.19)} €
    </Note>
  );
}
