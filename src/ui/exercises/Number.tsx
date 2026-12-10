import { useRef, useState } from 'react';
import { eur, near, parseNum } from '../../domain/format';
import type { Exercise } from '../../engine/exercise';
import { Footer, Note, ResultBox, Reveal, TaskText } from '../common';
import { formatAmount } from './BookingEditor';
import type { ExProps } from './types';

type Final = { ok: boolean; firstOk: boolean; skip?: boolean };

/** Rechenaufgabe mit Zahl als Antwort (z. B. Eigenkapitalvergleich). */
export function NumberExercise({ ex, onFirst, onFinal, onNext }: ExProps<Extract<Exercise, { kind: 'wis' }>>) {
  const q = ex.q;
  const unit = q.u ?? '€';
  const fv = (x: number) => `${eur(x)} ${unit}`;
  const [val, setVal] = useState('');
  const [tries, setTries] = useState(0);
  const [msg, setMsg] = useState<{ title: string; sub?: string; warn?: boolean } | null>(null);
  const [final, setFinal] = useState<Final | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const finish = (ok: boolean, skip = false) => {
    setFinal({ ok, firstOk: ok && tries === 0, skip });
    setMsg(null);
    onFinal(ok);
  };

  const check = () => {
    const v = parseNum(val);
    if (Number.isNaN(v)) {
      setMsg({ title: 'Gib eine Zahl ein.', warn: true });
      return;
    }
    const ok = near(v, q.a);
    if (tries === 0) onFirst(ok, ok ? undefined : `Wissen: ${q.k}`);
    if (!ok && tries === 0) {
      setTries(1);
      setMsg({ title: `${fv(v)} stimmt noch nicht.`, sub: q.h });
      navigator.vibrate?.(40);
      input.current?.select();
      return;
    }
    finish(ok);
  };

  const skip = () => {
    if (tries === 0) onFirst(false, `Wissen: ${q.k}`);
    finish(false, true);
  };

  const v = parseNum(val);
  const tone = final ? (final.ok ? 'is-ok' : 'is-bad') : msg && !msg.warn ? 'is-bad' : '';

  return (
    <>
      <div className="ex">
        <div className="ex-head">{q.k} · Rechnen</div>
        <TaskText className="q-text" text={q.q} />
        <label className={`num ${tone}`}>
          <input
            ref={input}
            className="num-i"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0"
            value={val}
            disabled={!!final}
            onChange={(e) => setVal(formatAmount(e.target.value))}
            onBlur={() => {
              if (!Number.isNaN(v) && val.trim()) setVal(eur(v));
            }}
            aria-label="Antwort"
            autoFocus={!('ontouchstart' in window)}
          />
          <span className="num-u">{unit}</span>
        </label>
        {msg && (
          <Reveal className="fb-block" role="status">
            <ResultBox tone={msg.warn ? 'warn' : 'bad'}>
              <div className="rbox-t">{msg.title}</div>
              {msg.sub && <p className="rbox-p">{msg.sub}</p>}
            </ResultBox>
            {!msg.warn && <p className="fb-x">Versuch es nochmal.</p>}
          </Reveal>
        )}
        {final && (
          <Reveal className="explain">
            <ResultBox tone={final.ok ? 'ok' : 'bad'}>
              <div className="rbox-t">{final.ok ? `${fv(q.a)} – stimmt.` : `Richtig ist ${fv(q.a)}.`}</div>
              <Note title="Rechenweg">{q.e}</Note>
            </ResultBox>
          </Reveal>
        )}
      </div>
      <Footer
        status={final ? (final.ok ? (final.firstOk ? 'ok' : 'okTip') : final.skip ? 'skip' : 'bad') : 'idle'}
        title={final ? (final.ok ? (final.firstOk ? 'Richtig!' : 'Richtig mit Tipp') : final.skip ? 'Lösung' : 'Nicht ganz') : undefined}
        primary={final ? { label: 'Weiter', onClick: onNext } : { label: 'Prüfen', onClick: check, disabled: !val.trim() }}
        secondary={final ? [] : [{ label: 'Lösung zeigen', onClick: skip }]}
      />
    </>
  );
}
