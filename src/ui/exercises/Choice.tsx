import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ACC, EXAMPLES, TYP, WHY, nm } from '../../domain/content';
import { GFA, GFN, GFS, GF_KEYS, gfExplain, gfText } from '../../domain/grundfall';
import type { Exercise } from '../../engine/exercise';
import { seeded, shuffle } from '../../engine/random';
import { Footer, Note, ResultBox, Reveal, SolutionTable, TaskText } from '../common';
import type { ExProps } from './types';

interface Opt {
  key: string;
  label: string;
}

interface Explained {
  title: string;
  sub?: string;
  body?: ReactNode;
}

export interface ChoiceSpec {
  header: string;
  question: ReactNode;
  ask?: string;
  options: Opt[];
  layout: 'grid' | 'list';
  correct: string;
  /** Nach dem ersten Fehler nochmal versuchen duerfen? */
  retry: boolean;
  tip: (chosen: string) => { title: string; sub?: string };
  cat: string;
  explain: (chosen: string, ok: boolean) => Explained;
}

type Final = { ok: boolean; firstOk: boolean; chosen: string; ex: Explained };

export function ChoiceExercise({ spec, onFirst, onFinal, onNext }: { spec: ChoiceSpec } & Pick<ExProps, 'onFirst' | 'onFinal' | 'onNext'>) {
  const [sel, setSel] = useState<string | null>(null);
  const [wrong, setWrong] = useState<string[]>([]);
  const [tip, setTip] = useState<{ title: string; sub?: string } | null>(null);
  const [final, setFinal] = useState<Final | null>(null);

  const check = () => {
    if (sel === null || final) return;
    const ok = sel === spec.correct;
    const first = wrong.length === 0;
    if (first) onFirst(ok, ok ? undefined : spec.cat);
    if (!ok && spec.retry && first) {
      setWrong([sel]);
      setTip(spec.tip(sel));
      setSel(null);
      navigator.vibrate?.(40);
      return;
    }
    if (!ok) navigator.vibrate?.(40);
    setTip(null);
    setFinal({ ok, firstOk: ok && first, chosen: sel, ex: spec.explain(sel, ok) });
    onFinal(ok);
  };

  // Ziffern 1–9 waehlen eine Antwort (Tastatur).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (final || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && ['INPUT', 'TEXTAREA'].includes(t.tagName)) return;
      const n = Number(e.key);
      if (n >= 1 && n <= spec.options.length) {
        const o = spec.options[n - 1];
        if (!wrong.includes(o.key)) setSel(o.key);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [final, spec.options, wrong]);

  const state = (k: string) => {
    if (final) {
      if (k === spec.correct) return 'is-ok';
      if (k === final.chosen || wrong.includes(k)) return 'is-bad';
      return 'is-off';
    }
    if (wrong.includes(k)) return 'is-bad is-off';
    return sel === k ? 'is-sel' : '';
  };

  return (
    <>
      <div className="ex">
        <div className="ex-head">{spec.header}</div>
        <div className="q">{spec.question}</div>
        {spec.ask && <div className="ask">{spec.ask}</div>}
        <div className={`opts opts-${spec.layout}`} role="radiogroup">
          {spec.options.map((o, i) => (
            <button
              key={o.key}
              type="button"
              role="radio"
              aria-checked={sel === o.key}
              className={`opt ${state(o.key)}`}
              disabled={!!final || wrong.includes(o.key)}
              onClick={() => setSel(o.key)}
            >
              <span className="opt-n" aria-hidden="true">{i + 1}</span>
              <span className="opt-l">{o.label}</span>
            </button>
          ))}
        </div>
        {tip && (
          <Reveal className="fb-block" role="status">
            <ResultBox tone="bad">
              <div className="rbox-t">{tip.title}</div>
              {tip.sub && <p className="rbox-p">{tip.sub}</p>}
            </ResultBox>
            <p className="fb-x">Versuch es nochmal.</p>
          </Reveal>
        )}
        {final && (
          <Reveal className="explain">
            <ResultBox tone={final.ok ? 'ok' : 'bad'}>
              <div className="rbox-t">{final.ex.title}</div>
              {final.ex.sub && <p className="rbox-p">{final.ex.sub}</p>}
              {final.ex.body}
            </ResultBox>
          </Reveal>
        )}
      </div>
      <Footer
        status={final ? (final.ok ? (final.firstOk ? 'ok' : 'okTip') : 'bad') : 'idle'}
        title={final ? (final.ok ? (final.firstOk ? 'Richtig!' : 'Richtig mit Tipp') : 'Nicht ganz') : undefined}
        primary={final ? { label: 'Weiter', onClick: onNext } : { label: 'Prüfen', onClick: check, disabled: sel === null }}
      />
    </>
  );
}

// ---------- Aufgaben-Beschreibungen je Typ ----------

const AccChip = ({ k }: { k: string }) => <span className="acc-chip">{nm(k)}</span>;

export function specFor(ex: Exercise): ChoiceSpec | null {
  switch (ex.kind) {
    case 'art': {
      const sol = ACC[ex.k].type;
      return {
        header: 'Kontoart',
        question: <>Was für ein Konto ist <AccChip k={ex.k} />?</>,
        options: (['A', 'P', 'W', 'E'] as const).map((t) => ({ key: t, label: TYP[t] })),
        layout: 'grid',
        correct: sol,
        retry: true,
        cat: `Kontoart: ${TYP[sol]}konto falsch eingeordnet`,
        tip: (a) => ({
          title: `Nicht ${TYP[a as 'A']}.`,
          sub: sol === 'A' || sol === 'P'
            ? 'Das Konto steht in der Bilanz – am 31.12. kann man es nachzählen oder nachschauen. Gehört es uns, oder schulden wir es?'
            : 'Das Konto steht nicht in der Bilanz – es ist im Laufe des Jahres passiert. Kostet es Geld, oder bringt es Geld?',
        }),
        explain: (_a, ok) => ({
          title: ok ? `${nm(ex.k)} ist ein ${TYP[sol]}konto.` : `${nm(ex.k)} ist ${TYP[sol]}.`,
          sub: [WHY[ex.k], sol === 'A' || sol === 'P' ? 'Bestandskonto: steht in der Bilanz.' : 'Erfolgskonto: verändert den Gewinn, steht in der GuV.']
            .filter(Boolean)
            .join(' '),
          body: EXAMPLES[ex.k] ? <Note title={`Beispiele für ${nm(ex.k)}`}>{EXAMPLES[ex.k]}</Note> : undefined,
        }),
      };
    }
    case 'sh': {
      const ty = ACC[ex.k].type;
      const sol = ex.sol;
      const word = (s: string) => (s === 'S' ? 'Soll' : 'Haben');
      const rule =
        ty === 'A' ? 'Aktivkonten stehen links in der Bilanz: mehr im Soll, weniger im Haben.'
          : ty === 'P' ? 'Passivkonten stehen rechts in der Bilanz: mehr im Haben, weniger im Soll.'
            : ty === 'W' ? 'Aufwand verhält sich wie ein Aktivkonto: er entsteht im Soll.'
              : 'Ertrag verhält sich wie ein Passivkonto: er entsteht im Haben.';
      return {
        header: 'Soll oder Haben?',
        question: (
          <>
            <AccChip k={ex.k} />
            <span className="q-line">
              {ty === 'W' ? 'Dieser Aufwand fällt an (z. B. wir bezahlen ihn).' : ty === 'E' ? 'Dieser Ertrag fällt an.' : `Das Konto wird ${ex.up ? 'mehr' : 'weniger'}.`}
            </span>
          </>
        ),
        options: [{ key: 'S', label: 'Soll' }, { key: 'H', label: 'Haben' }],
        layout: 'grid',
        correct: sol,
        retry: false,
        cat: `Soll/Haben bei ${TYP[ty]}konten`,
        tip: () => ({ title: '' }),
        explain: (a, ok) => ({
          title: ok
            ? `${word(sol)} – ${TYP[ty]}${ty === 'A' || ty === 'P' ? `, wird ${ex.up ? 'mehr' : 'weniger'}` : ''}.`
            : `Nicht ${word(a)}, sondern ${word(sol)}.`,
          sub: (ok ? '' : `${nm(ex.k)} ist ${TYP[ty]}${ty === 'A' || ty === 'P' ? ` und wird ${ex.up ? 'mehr' : 'weniger'}` : ''}. `) + rule,
          body: EXAMPLES[ex.k] ? <Note title={`Beispiele für ${nm(ex.k)}`}>{EXAMPLES[ex.k]}</Note> : undefined,
        }),
      };
    }
    case 'gf': {
      const sol = ex.gf;
      return {
        header: 'Grundfall',
        question: <TaskText className="q-text" text={gfText(ex.it)} />,
        ask: 'Welche Bilanzveränderung liegt vor?',
        options: GF_KEYS.map((g) => ({ key: g, label: GFN[g] })),
        layout: 'grid',
        correct: sol,
        retry: true,
        cat: `Grundfall: ${GFN[sol]} nicht erkannt`,
        tip: (a) => ({
          title: `Nicht ${GFN[a as 'AT']}.`,
          sub: 'Bestimm zuerst die Konten: Aktiv oder Passiv? Und werden sie mehr oder weniger? Daraus folgt der Fall.',
        }),
        explain: (_a, ok) => ({
          title: ok ? `${GFN[sol]} – ${GFS[sol]}.` : `Das ist ${GFA[sol]}.`,
          body: (
            <>
              <Note title="Betroffene Konten">
                <ul className="plain">
                  {gfExplain(ex.it).map((s) => <li key={s}>{s}</li>)}
                </ul>
              </Note>
              <div className="lbl">Buchungssatz</div>
              <SolutionTable S={ex.it.S} H={ex.it.H} />
              <div className="src">Quelle: {ex.it.src}</div>
            </>
          ),
        }),
      };
    }
    case 'gfb': {
      const si = ex.opts.findIndex((o) => o.gf === ex.c);
      return {
        header: 'Grundfall',
        question: <>Welcher Geschäftsfall ist <b>{GFA[ex.c]}</b>?</>,
        options: ex.opts.map((o, i) => ({ key: String(i), label: gfText(o.it) })),
        layout: 'list',
        correct: String(si),
        retry: true,
        cat: `Grundfall: Beispiel für ${GFN[ex.c]} nicht erkannt`,
        tip: (a) => ({ title: `Das ist ${GFA[ex.opts[+a].gf]}.`, sub: `Gesucht: ${GFN[ex.c]} – ${GFS[ex.c]}.` }),
        explain: (_a, ok) => ({
          title: ok ? `Genau, das ist ${GFA[ex.c]}.` : `Gesucht war: ${gfText(ex.opts[si].it)}`,
          body: (
            <Note title="Warum">
              <ul className="plain">
                {gfExplain(ex.opts[si].it).map((s) => <li key={s}>{s}</li>)}
              </ul>
              <p className="note-p">Deshalb: {GFS[ex.c]}.</p>
            </Note>
          ),
        }),
      };
    }
    case 'wis': {
      const q = ex.q;
      if (q.t === 'num' || !q.o) return null;
      const order = shuffle(q.o.map((_, i) => i), seeded(q.id + Date.now()));
      return {
        header: q.k,
        question: <TaskText className="q-text" text={q.q} />,
        options: order.map((i) => ({ key: String(i), label: q.o![i] })),
        layout: 'list',
        correct: String(q.a),
        retry: true,
        cat: `Wissen: ${q.k}`,
        tip: () => ({ title: 'Nicht ganz.', sub: q.h }),
        explain: (_a, ok) => ({
          title: ok ? q.o![q.a] : `Richtig ist: ${q.o![q.a]}`,
          body: <Note title="Erklärung">{q.e}</Note>,
        }),
      };
    }
    default:
      return null;
  }
}

/** Haelt die Spezifikation stabil (z. B. gemischte Antwortreihenfolge). */
export function ChoiceFor(props: ExProps) {
  const spec = useMemo(() => specFor(props.ex), [props.ex]);
  if (!spec) return null;
  return <ChoiceExercise spec={spec} onFirst={props.onFirst} onFinal={props.onFinal} onNext={props.onNext} />;
}
