import { useState } from 'react';
import type { Exercise } from '../../engine/exercise';
import { Btn, Footer, Html, Reveal } from '../common';
import type { ExProps } from './types';

const RATING = ['Nicht gewusst', 'Teilweise', 'Gewusst'] as const;

/** Offene Klausurfrage: selbst antworten, Musterloesung ansehen, ehrlich bewerten. */
export function OpenExercise({ ex, onFirst, onFinal, onNext }: ExProps<Extract<Exercise, { kind: 'open' }>>) {
  const q = ex.q;
  const [text, setText] = useState('');
  const [shown, setShown] = useState(false);
  const [rate, setRate] = useState<number | null>(null);
  const pts = String(q.p).replace('.', ',');

  const choose = (v: number) => {
    if (rate !== null) return;
    setRate(v);
    onFirst(v === 2, v === 2 ? undefined : `Erklären: ${q.k}`);
    // Offene Fragen kommen in der Lektion nicht nochmal – die Wiederholung uebernimmt das.
    onFinal(true);
  };

  return (
    <>
      <div className="ex">
        <div className="ex-head">
          {q.k} · Erklären · {pts} {q.p === 1 ? 'Punkt' : 'Punkte'}
        </div>
        <p className="q-text">{q.q}</p>
        <textarea
          className="otx"
          rows={5}
          value={text}
          disabled={shown}
          onChange={(e) => setText(e.target.value)}
          placeholder="Deine Antwort in Stichpunkten – so wie in der Klausur"
        />
        {shown && (
          <Reveal className="explain">
            <div className="lbl">Musterlösung · {pts} P.</div>
            <Html className="msol" html={q.sol} />
            <p className="explain-sub">Vergleich ehrlich mit deiner Antwort: Hättest du die Punkte bekommen?</p>
            <div className="rate" role="radiogroup" aria-label="Selbsteinschätzung">
              {RATING.map((label, v) => (
                <Btn
                  key={label}
                  variant={rate === v ? (v === 2 ? 'ok' : v === 1 ? 'warn' : 'bad') : 'ghost'}
                  onClick={() => choose(v)}
                  disabled={rate !== null && rate !== v}
                  aria-pressed={rate === v}
                >
                  {label}
                </Btn>
              ))}
            </div>
          </Reveal>
        )}
      </div>
      <Footer
        status={rate === null ? 'idle' : rate === 2 ? 'ok' : 'skip'}
        title={rate === null ? undefined : rate === 2 ? 'Stark!' : rate === 1 ? 'Fast – kommt in die Wiederholung' : 'Kommt in die Wiederholung'}
        primary={
          rate !== null
            ? { label: 'Weiter', onClick: onNext }
            : shown
              ? { label: 'Bewerten', onClick: () => {}, disabled: true }
              : { label: 'Musterlösung zeigen', onClick: () => setShown(true) }
        }
      />
    </>
  );
}
