import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as RKE } from 'react';
import { SIDE, searchAccounts, why } from '../../domain/accounts';
import { checkBooking, hintLines, type BookingResult, type CheckedRow, type HintLine } from '../../domain/booking';
import { ACC, CONF, ITEMS, PAIR, nm } from '../../domain/content';
import { eur, parseNum } from '../../domain/format';
import type { GenItem } from '../../domain/generate';
import type { Item, Row, Side } from '../../domain/types';
import type { Exercise } from '../../engine/exercise';
import { seeded, shuffle } from '../../engine/random';
import { CheckList, Footer, Note, ResultBox, Reveal, SolutionTable, TaskText } from '../common';
import { IconPlus, IconSearch, IconX } from '../icons';
import type { ExProps } from './types';

interface Slot {
  k: string | null;
  amt: string;
}
type Rows = Record<Side, Slot[]>;
type Mark = 'ok' | 'warn' | 'bad';

const isGen = (it: Item | GenItem): it is GenItem => 'gen' in it && it.gen === true;

/**
 * Konten der Loesung + passende Ablenker (typische Verwechslungen zuerst).
 * pool = Konten, aus denen Ablenker kommen sollen (z. B. alle Konten einer T-Konten-Aufgabe).
 */
function bankFor(item: Item, pool?: string[]): string[] {
  const sol = [...new Set([...item.S, ...item.H].map((r) => r[0]))];
  const cand: string[] = [];
  for (const k of sol) {
    if (CONF[k]) cand.push(CONF[k][0]);
    if (PAIR[k]) cand.push(PAIR[k]);
    const rev = Object.entries(PAIR).find(([, b]) => b === k);
    if (rev) cand.push(rev[0]);
  }
  if (pool) {
    cand.push(...shuffle(pool, seeded(item.id + 'pool')));
    const distract = [...new Set(cand)].filter((k) => ACC[k] && !sol.includes(k) && (!['8010', '8020'].includes(k) || sol.some((s) => ACC[s].type === 'X')));
    const total = Math.min(10, Math.max(6, sol.length + 4));
    return shuffle([...sol, ...distract.slice(0, Math.max(0, total - sol.length))], seeded(item.id));
  }
  const freq = new Map<string, number>();
  for (const it of ITEMS) if (it.lv === item.lv) for (const [k] of [...it.S, ...it.H]) freq.set(k, (freq.get(k) ?? 0) + 1);
  cand.push(...shuffle([...freq.keys()], seeded(item.id + 'lv')).sort((a, b) => freq.get(b)! - freq.get(a)!));
  cand.push('2800', '2880', '2400', '4400', '2600', '4800');
  // Abschlusskonten (EBK, SBK, GuV) nur anbieten, wenn die Loesung selbst eins nutzt.
  const closing = sol.some((s) => ACC[s].type === 'X');
  const distract = [...new Set(cand)].filter((k) => ACC[k] && !sol.includes(k) && (closing || ACC[k].type !== 'X'));
  const total = Math.min(9, Math.max(6, sol.length + 3));
  return shuffle([...sol, ...distract.slice(0, Math.max(0, total - sol.length))], seeded(item.id));
}

function emptyRows(n: number): Rows {
  const mk = () => Array.from({ length: n }, () => ({ k: null, amt: '' }));
  return { S: mk(), H: mk() };
}

export function BookingExercise({ ex, bank, ctxSeen, bankAccounts, onFirst, onFinal, onNext }: ExProps<Extract<Exercise, { kind: 'bs' }>>) {
  const item = ex.item;
  const gen = isGen(item);
  const nRows = item.rows ?? (gen ? (item.ust ? 2 : 1) : 2);
  const [rows, setRows] = useState<Rows>(() => emptyRows(nRows));
  const [active, setActive] = useState<{ side: Side; i: number } | null>(null);
  const [picker, setPicker] = useState<{ side: Side; i: number } | false>(false);
  const [query, setQuery] = useState('');
  const touch = typeof window !== 'undefined' && matchMedia('(pointer: coarse)').matches;
  const [tries, setTries] = useState(0);
  const [warn, setWarn] = useState<string | null>(null);
  const [hint, setHint] = useState<{ msg: string; lines: HintLine[]; none?: boolean } | null>(null);
  const [marks, setMarks] = useState<Record<string, Mark>>({});
  const [final, setFinal] = useState<{ res: BookingResult | null; ok: boolean; firstOk: boolean; skip: boolean } | null>(null);
  const amtRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const searchRef = useRef<HTMLInputElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);
  const [focusAmt, setFocusAmt] = useState<string | null>(null);
  const pickerRef = useRef<HTMLDivElement>(null);

  // Zeile mit aufgeklappter Kontenauswahl oben ins Bild holen – Zeile und Vorschlaege zusammen sichtbar.
  useEffect(() => {
    if (picker) pickerRef.current?.parentElement?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [picker]);

  useLayoutEffect(() => {
    if (!focusAmt) return;
    amtRefs.current[focusAmt]?.focus();
    setFocusAmt(null);
  }, [focusAmt]);

  const chips = useMemo(() => bankFor(item, bankAccounts), [item, bankAccounts]);
  const results = useMemo(() => searchAccounts(query, 8), [query]);
  const used = new Set([...rows.S, ...rows.H].map((s) => s.k).filter(Boolean) as string[]);
  const locked = !!final;

  const update = (side: Side, i: number, patch: Partial<Slot>) => {
    setRows((r) => ({ ...r, [side]: r[side].map((s, j) => (j === i ? { ...s, ...patch } : s)) }));
    setMarks({});
    setWarn(null);
  };

  /** Naechste leere Kontozeile: erst Soll, dann Haben. */
  const nextEmpty = (r: Rows, after?: { side: Side; i: number }) => {
    const order: { side: Side; i: number }[] = [
      ...r.S.map((_, i) => ({ side: 'S' as Side, i })),
      ...r.H.map((_, i) => ({ side: 'H' as Side, i })),
    ];
    const start = after ? order.findIndex((o) => o.side === after.side && o.i === after.i) + 1 : 0;
    return [...order.slice(start), ...order.slice(0, start)].find((o) => !r[o.side][o.i].k) ?? null;
  };

  const place = (k: string) => {
    if (locked) return;
    const target = picker || active || nextEmpty(rows);
    if (!target) return;
    update(target.side, target.i, { k });
    setQuery('');
    setPicker(false);
    setActive(target);
    // Betrag gleich eintippen (Fokus direkt nach dem Neuzeichnen, siehe useLayoutEffect)
    setFocusAmt(`${target.side}${target.i}`);
  };

  /** Kontenauswahl unter der Zeile auf-/zuklappen (nochmal tippen = zu). */
  const openPicker = (side: Side, i: number, q = '') => {
    setActive({ side, i });
    setQuery(q);
    setPicker((p) => (p && p.side === side && p.i === i && !q ? false : { side, i }));
  };

  const addRow = (side: Side) => {
    setRows((r) => ({ ...r, [side]: [...r[side], { k: null, amt: '' }] }));
    setActive({ side, i: rows[side].length });
  };

  const clearRow = (side: Side, i: number) => {
    setRows((r) => {
      const list = r[side].length > 1 && !r[side][i].k && !r[side][i].amt ? r[side].filter((_, j) => j !== i) : r[side].map((s, j) => (j === i ? { k: null, amt: '' } : s));
      return { ...r, [side]: list };
    });
    setActive({ side, i: 0 });
    setMarks({});
  };

  /** Eingabe einer Seite als Zeilen – oder eine Fehlermeldung. */
  const collect = (side: Side): Row[] | string => {
    const out: Row[] = [];
    for (const s of rows[side]) {
      if (!s.k && !s.amt.trim()) continue;
      const a = parseNum(s.amt);
      if (!s.k || Number.isNaN(a)) return 'Jede Zeile braucht Konto und Betrag.';
      out.push([s.k, a]);
    }
    return out;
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
    setActive(null);
    onFinal(ok);
    if (!ok) navigator.vibrate?.(40);
  };

  const check = (none = false) => {
    if (locked) return;
    let uS: Row[] = [];
    let uH: Row[] = [];
    if (!none) {
      const s = collect('S');
      const h = collect('H');
      if (typeof s === 'string' || typeof h === 'string') return setWarn(typeof s === 'string' ? s : (h as string));
      if (!s.length && !h.length) return setWarn(gen ? 'Wähle Konten für Soll und Haben und trag die Beträge ein.' : 'Wähle Konten für Soll und Haben – oder „Keine Buchung“.');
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

  const onSearchKey = (e: RKE<HTMLInputElement>) => {
    if (e.key === 'Enter' && results[0]) {
      e.preventDefault();
      place(results[0]);
    } else if (e.key === 'Escape') {
      if (query) setQuery('');
      else setPicker(false);
    }
  };

  /** Tippen auf einem Kontofeld startet die Suche (Tastatur am PC). */
  const onSlotKey = (side: Side, i: number) => (e: RKE<HTMLButtonElement>) => {
    if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      openPicker(side, i, e.key);
    } else if ((e.key === 'Backspace' || e.key === 'Delete') && rows[side][i].k) {
      update(side, i, { k: null });
    }
  };

  /** Kontenauswahl direkt unter der Zeile (kein eigenes Fenster). */
  const pickerPanel = (side: Side, i: number) => (
    <div className="picker picker-inline" ref={pickerRef} role="group" aria-label={`Konto für ${SIDE[side]}, Zeile ${i + 1}`}>
      <label className="bank-search">
        <IconSearch size={18} />
        <input
          ref={searchRef}
          data-own-enter="1"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onSearchKey}
          placeholder="Nummer oder Name suchen"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="done"
          aria-label="Konto suchen"
          autoFocus={!touch || !!query}
        />
        {query && (
          <button type="button" className="bank-clear" onClick={() => setQuery('')} aria-label="Suche leeren">
            <IconX size={14} />
          </button>
        )}
      </label>
      {shown.length > 0 && (
        <div className="chips">
          {shown.map((k) => (
            <button key={k} type="button" className={`chip${used.has(k) ? ' is-used' : ''}`} onClick={() => place(k)}>
              <b>{k}</b> {ACC[k].name}
            </button>
          ))}
        </div>
      )}
      {query.trim() && !results.length && <div className="bank-empty">Kein Konto gefunden.</div>}
      {!query.trim() && !bank && <div className="bank-empty">Klausur-Modus: Konto über die Suche finden.</div>}
      <div className="picker-foot">
        {rows[side][i].k && (
          <button type="button" className="picker-del" onClick={() => { update(side, i, { k: null }); setPicker(false); }}>
            Konto entfernen
          </button>
        )}
        <button type="button" className="picker-close" onClick={() => setPicker(false)}>
          Zuklappen
        </button>
      </div>
    </div>
  );

  const sideBlock = (side: Side) => (
    <div className="bk-side">
      <div className="bk-lbl">{SIDE[side]}</div>
      {rows[side].map((s, i) => {
        const key = `${side}${i}`;
        const isActive = !locked && active?.side === side && active.i === i;
        const v = parseNum(s.amt);
        return (
          <div key={key} className={`bk-row${marks[key] ? ` m-${marks[key]}` : ''}`}>
            <button
              type="button"
              className={`bk-acc${isActive ? ' is-active' : ''}${s.k ? '' : ' is-empty'}`}
              onClick={() => openPicker(side, i)}
              onKeyDown={onSlotKey(side, i)}
              disabled={locked}
              aria-label={`${SIDE[side]}, Zeile ${i + 1}: ${s.k ? nm(s.k) : 'Konto wählen'}`}
            >
              {s.k ? (
                <>
                  <span className="bk-nr">{s.k}</span>
                  <span className="bk-name">{ACC[s.k]?.name}</span>
                </>
              ) : (
                <span className="bk-ph">Konto wählen</span>
              )}
            </button>
            <label className="bk-amt">
              <input
                ref={(el) => {
                  amtRefs.current[key] = el;
                }}
                inputMode="decimal"
                autoComplete="off"
                placeholder="Betrag"
                value={s.amt}
                disabled={locked}
                onFocus={() => setActive({ side, i })}
                onChange={(e) => update(side, i, { amt: e.target.value })}
                onBlur={() => {
                  if (!Number.isNaN(v) && s.amt.trim()) update(side, i, { amt: eur(v) });
                }}
                aria-label={`Betrag ${SIDE[side]}, Zeile ${i + 1}`}
              />
              <span>€</span>
            </label>
            {!locked && (s.k || s.amt || rows[side].length > 1) && (
              <button type="button" className="bk-del" onClick={() => clearRow(side, i)} aria-label="Zeile leeren">
                <IconX size={16} />
              </button>
            )}
            {picker && !locked && picker.side === side && picker.i === i && pickerPanel(side, i)}
          </div>
        );
      })}
      {!locked && (
        <button type="button" className="bk-add" onClick={() => addRow(side)}>
          <IconPlus size={16} /> Zeile
        </button>
      )}
    </div>
  );

  const shown = query.trim() ? results : bank ? chips : [];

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

        <div className="bk">
          {sideBlock('S')}
          <div className="bk-an">an</div>
          {sideBlock('H')}
        </div>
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
