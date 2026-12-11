import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { UNIT_BY_ID, type Lesson } from '../engine/course';
import { fromId, makeGenBooking, makeGfb, type Exercise } from '../engine/exercise';
import { shuffle } from '../engine/random';
import { completeLesson, getProgress, markTipsSeen, recordAnswer, streakOf, useProgress } from '../store/progress';
import { Btn, Modal, ProgressBar } from './common';
import { BookingExercise } from './exercises/Booking';
import { ChoiceFor } from './exercises/Choice';
import { NumberExercise } from './exercises/Number';
import { OpenExercise } from './exercises/Open';
import type { ExProps } from './exercises/types';
import { IconBolt, IconClock, IconFlame, IconTarget, IconTrophy, IconX } from './icons';
import { TipsView } from './Tips';

export type SessionSpec =
  | { kind: 'lesson'; lesson: Lesson }
  | { kind: 'review'; ids: string[]; title: string }
  /** Freies Ueben aus der Themen-Uebersicht */
  | { kind: 'practice'; ids: string[]; title: string; extra?: Lesson['extra'] };

function extraFor(extra: Lesson['extra']): Exercise | null {
  return extra === 'gen0' ? makeGenBooking(false) : extra === 'gen1' ? makeGenBooking(true) : extra === 'gfb' ? makeGfb() : null;
}

interface Entry {
  key: string;
  origin: number;
  ex: Exercise;
}

/**
 * Reihenfolge bei jedem Start neu mischen. Mehrteilige Aufgaben (gleiche Ausgangslage
 * direkt hintereinander) bleiben als Block in ihrer Reihenfolge zusammen.
 */
export function shuffleBlocks(list: Exercise[]): Exercise[] {
  const blocks: Exercise[][] = [];
  list.forEach((e, i) => {
    if (i > 0 && sameChain(list[i - 1], e)) blocks[blocks.length - 1].push(e);
    else blocks.push([e]);
  });
  return shuffle(blocks).flat();
}

function buildQueue(spec: SessionSpec): Exercise[] {
  if (spec.kind === 'review') return shuffleBlocks(spec.ids.map(fromId).filter((x): x is Exercise => !!x));
  if (spec.kind === 'practice') {
    const list = shuffleBlocks(spec.ids.map(fromId).filter((x): x is Exercise => !!x));
    const extra = list.length >= 5 ? extraFor(spec.extra) : null;
    if (extra) list.splice(1 + Math.floor(Math.random() * (list.length - 1)), 0, extra);
    return list;
  }
  const L = spec.lesson;
  let list = L.pool.map(fromId).filter((x): x is Exercise => !!x);
  // gemischt; offene Fragen (zum Selbstbewerten) bleiben am Ende
  list = [...shuffleBlocks(list.filter((e) => e.kind !== 'open')), ...shuffleBlocks(list.filter((e) => e.kind === 'open'))];
  const extra = extraFor(L.extra);
  if (extra) {
    const at = 1 + Math.floor(Math.random() * Math.max(1, list.length - 1));
    list.splice(at, 0, extra);
  }
  return list;
}

/**
 * Gehoert die Aufgabe zur selben mehrteiligen Aufgabe wie die davor? Eigenstaendige Aufgaben
 * mit nur allgemeiner Anweisung (loose) haengen nur ueber Teil a/b/c zusammen.
 */
function sameChain(prev: Exercise | undefined, cur: Exercise): boolean {
  if (!prev || prev.kind !== 'bs' || cur.kind !== 'bs') return false;
  const key = (e: Extract<Exercise, { kind: 'bs' }>) => (e.item.loose ? 'L:' + e.item.id.replace(/[a-z]$/, '') : e.item.ctx ? 'C:' + e.item.ctx : null);
  const k = key(cur);
  return !!k && key(prev) === k;
}

/** Hat die Aufgabe dieselbe Ausgangslage wie die davor? (mehrteilige Aufgaben) */
function sameCtx(prev: Exercise | undefined, cur: Exercise): boolean {
  return !!prev && prev.kind === 'bs' && cur.kind === 'bs' && !!cur.item.ctx && prev.item.ctx === cur.item.ctx;
}

function ExerciseView(p: ExProps) {
  switch (p.ex.kind) {
    case 'bs':
      return <BookingExercise {...(p as ExProps<Extract<Exercise, { kind: 'bs' }>>)} />;
    case 'open':
      return <OpenExercise {...(p as ExProps<Extract<Exercise, { kind: 'open' }>>)} />;
    case 'wis':
      if (p.ex.q.t === 'num') return <NumberExercise {...(p as ExProps<Extract<Exercise, { kind: 'wis' }>>)} />;
      return <ChoiceFor {...p} />;
    default:
      return <ChoiceFor {...p} />;
  }
}

export function LessonScreen({ spec, onClose }: { spec: SessionSpec; onClose: () => void }) {
  const p = useProgress();
  const unit = spec.kind === 'lesson' ? UNIT_BY_ID[spec.lesson.unitId] : null;
  const needsTips = !!unit && spec.kind === 'lesson' && spec.lesson.idx === 0 && !p.tips[unit.id];

  const initial = useMemo(() => buildQueue(spec), [spec]);
  const [queue, setQueue] = useState<Entry[]>(() => initial.map((ex, i) => ({ key: `e${i}`, origin: i, ex })));
  const [pos, setPos] = useState(0);
  const [phase, setPhase] = useState<'tips' | 'run' | 'done'>(needsTips ? 'tips' : 'run');
  const [confirmClose, setConfirmClose] = useState(false);
  const first = useRef(new Map<number, boolean>());
  const requeued = useRef(new Set<number>());
  const [cleared, setCleared] = useState(0);
  const [result, setResult] = useState<{ xp: number; acc: number; ms: number; streak: number; extended: boolean } | null>(null);
  const started = useRef(Date.now());
  const lessonRef = useRef<HTMLDivElement>(null);

  // Neue Aufgabe: Die Lektion scrollt in ihrem eigenen Bereich – den nach oben setzen.
  useLayoutEffect(() => {
    lessonRef.current?.scrollTo({ top: 0, behavior: 'instant' });
  }, [pos]);
  const streakBefore = useRef(streakOf(getProgress()));

  const total = initial.length;
  const cur = queue[pos];

  // Zurueck-Taste (Android) schliesst die Lektion nicht sofort.
  // Solange die Lektion offen ist, scrollt die Seite dahinter nicht mit.
  useEffect(() => {
    // nur einmal in den Verlauf (React startet Effekte im Entwicklungsmodus doppelt)
    if (!history.state?.lesson) history.pushState({ lesson: true }, '');
    const onPop = () => {
      history.pushState({ lesson: true }, '');
      setConfirmClose(true);
    };
    window.addEventListener('popstate', onPop);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('popstate', onPop);
      document.body.style.overflow = prev;
    };
  }, []);

  const close = () => {
    if (history.state?.lesson) history.back();
    onClose();
  };

  const requestClose = () => {
    if (phase === 'run' && (pos > 0 || first.current.size > 0)) setConfirmClose(true);
    else close();
  };

  const onFirst = (ok: boolean, cat?: string) => {
    if (!cur || first.current.has(cur.origin)) return;
    first.current.set(cur.origin, ok);
    recordAnswer(cur.ex.id, ok, cat);
  };

  const onFinal = (ok: boolean) => {
    if (!cur) return;
    if (ok || requeued.current.has(cur.origin)) {
      setCleared((c) => c + 1);
      return;
    }
    // Falsch: kommt am Ende der Lektion nochmal.
    requeued.current.add(cur.origin);
    const again = cur.ex.kind === 'gfb' ? makeGfb() : cur.ex;
    setQueue((q) => [...q, { key: `${cur.key}r`, origin: cur.origin, ex: again }]);
  };

  const onNext = () => {
    if (pos + 1 < queue.length) {
      setPos(pos + 1);
      return;
    }
    const answers = [...first.current.values()];
    const acc = answers.length ? answers.filter(Boolean).length / answers.length : 1;
    const xp = completeLesson(spec.kind === 'lesson' ? spec.lesson.id : null, acc, answers.length);
    const after = streakOf(getProgress());
    setResult({ xp, acc, ms: Date.now() - started.current, streak: after.days, extended: !streakBefore.current.today && after.today });
    setPhase('done');
  };

  if (phase === 'tips' && unit) {
    return (
      <div className="lesson">
        <header className="lesson-top">
          <button type="button" className="icon-btn" onClick={close} aria-label="Schließen">
            <IconX />
          </button>
        </header>
        <main className="lesson-body">
          <TipsView unit={unit} />
        </main>
        <footer className="foot foot-idle">
          <div className="foot-in">
            <Btn
              className="foot-main"
              onClick={() => {
                markTipsSeen(unit.id);
                setPhase('run');
              }}
              autoFocus
            >
              Los geht’s
            </Btn>
          </div>
        </footer>
      </div>
    );
  }

  if (phase === 'done' && result) {
    return <DoneScreen spec={spec} result={result} onClose={close} />;
  }

  if (!cur) {
    return (
      <div className="lesson">
        <main className="lesson-body">
          <p>Hier gibt es gerade nichts zu üben.</p>
          <Btn onClick={close}>Zurück</Btn>
        </main>
      </div>
    );
  }

  return (
    <div className="lesson" ref={lessonRef}>
      <header className="lesson-top">
        <button type="button" className="icon-btn" onClick={requestClose} aria-label="Lektion beenden">
          <IconX />
        </button>
        <ProgressBar value={cleared / total} label="Fortschritt der Lektion" />
        {requeued.current.has(cur.origin) && pos >= total && <span className="again">Nochmal</span>}
      </header>
      <main className="lesson-body" key={cur.key}>
        <ExerciseView ex={cur.ex} bank={p.settings.bank} ctxSeen={sameCtx(queue[pos - 1]?.ex, cur.ex)} onFirst={onFirst} onFinal={onFinal} onNext={onNext} />
      </main>
      {confirmClose && (
        <Modal onClose={() => setConfirmClose(false)}>
          <h3 className="modal-t">Lektion beenden?</h3>
          <p className="modal-s">Deine bisherigen Antworten bleiben in der Wiederholung gespeichert. XP gibt es erst, wenn du die Lektion fertig machst.</p>
          <div className="modal-a">
            <Btn onClick={() => setConfirmClose(false)} block autoFocus>
              Weiterlernen
            </Btn>
            <Btn variant="ghost" onClick={close} block>
              Beenden
            </Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

function DoneScreen({
  spec,
  result,
  onClose,
}: {
  spec: SessionSpec;
  result: { xp: number; acc: number; ms: number; streak: number; extended: boolean };
  onClose: () => void;
}) {
  const mins = Math.floor(result.ms / 60000);
  const secs = Math.floor((result.ms % 60000) / 1000);
  const pct = Math.round(result.acc * 100);
  const title =
    spec.kind === 'review' ? 'Wiederholung geschafft!' : spec.kind === 'practice' ? 'Übung geschafft!' : pct === 100 ? 'Perfekte Lektion!' : 'Lektion geschafft!';
  return (
    <div className="lesson done">
      <main className="done-body">
        <div className="done-burst" aria-hidden="true">
          {Array.from({ length: 14 }, (_, i) => (
            <i key={i} style={{ ['--i' as string]: i }} />
          ))}
          <span className="done-badge">
            <IconTrophy size={40} />
          </span>
        </div>
        <h1 className="done-title">{title}</h1>
        {spec.kind === 'lesson' && <p className="done-sub">{UNIT_BY_ID[spec.lesson.unitId].title} · Lektion {spec.lesson.idx + 1}</p>}
        {spec.kind === 'practice' && <p className="done-sub">{spec.title}</p>}
        <div className="tiles">
          <div className="tile tile-xp">
            <div className="tile-h">XP</div>
            <div className="tile-v"><IconBolt size={22} /> +{result.xp}</div>
          </div>
          <div className="tile tile-acc">
            <div className="tile-h">Genau</div>
            <div className="tile-v"><IconTarget size={22} /> {pct} %</div>
          </div>
          <div className="tile tile-time">
            <div className="tile-h">Zeit</div>
            <div className="tile-v"><IconClock size={22} /> {mins}:{String(secs).padStart(2, '0')}</div>
          </div>
        </div>
        {result.extended && (
          <div className="streak-up">
            <IconFlame size={40} className="is-lit" />
            <div>
              <b>{result.streak} {result.streak === 1 ? 'Tag' : 'Tage'} in Folge</b>
              <span>Serie für heute gesichert.</span>
            </div>
          </div>
        )}
        {pct < 100 && <p className="done-note">Was du falsch hattest, landet in der Wiederholung.</p>}
      </main>
      <footer className="foot foot-idle">
        <div className="foot-in">
          <Btn className="foot-main" onClick={onClose} autoFocus>
            Weiter
          </Btn>
        </div>
      </footer>
    </div>
  );
}
