import { useEffect, useMemo, useRef, useState } from 'react';
import { LESSONS, UNITS, type Lesson, type Unit } from '../engine/course';
import { useProgress, type Progress } from '../store/progress';
import { Btn, Modal } from './common';
import { IconBook, IconCheck, IconLock, IconStar, IconTrophy } from './icons';
import { TipsView } from './Tips';

type NodeState = 'done' | 'current' | 'locked' | 'open';

/** Erste nicht abgeschlossene Lektion = aktuelle Station. */
export function currentLesson(p: Progress): Lesson | null {
  return LESSONS.find((l) => !p.lessons[l.id]) ?? null;
}

function stateOf(l: Lesson, p: Progress, cur: Lesson | null): NodeState {
  if (p.lessons[l.id]) return 'done';
  if (cur && l.id === cur.id) return 'current';
  return 'locked';
}

// Zickzack wie ein Pfad: Versatz in px je Position.
const OFFSETS = [0, 46, 72, 46, 0, -46, -72, -46];

export function PathScreen({ onStart }: { onStart: (l: Lesson) => void }) {
  const p = useProgress();
  const cur = useMemo(() => currentLesson(p), [p]);
  const [sel, setSel] = useState<string | null>(null);
  const [tipsFor, setTipsFor] = useState<Unit | null>(null);
  const curRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    curRef.current?.scrollIntoView({ block: 'center' });
  }, []);

  useEffect(() => {
    if (!sel) return;
    const off = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('.node-wrap')) setSel(null);
    };
    document.addEventListener('mousedown', off);
    return () => document.removeEventListener('mousedown', off);
  }, [sel]);

  const curUnit = cur?.unitId;

  return (
    <div className="path">
      {UNITS.map((u) => {
        const done = u.lessons.filter((l) => p.lessons[l.id]).length;
        const isCur = u.id === curUnit;
        return (
          <section key={u.id} className="unit" aria-label={`Einheit ${u.no}: ${u.title}`}>
            <header className={`unit-head${isCur ? ' is-cur' : ''}${done === u.lessons.length ? ' is-done' : ''}`}>
              <div className="unit-txt">
                <div className="unit-kicker">
                  Einheit {u.no} · {done}/{u.lessons.length}
                </div>
                <h2 className="unit-title">{u.title}</h2>
                <p className="unit-sub">{u.sub}</p>
              </div>
              <button type="button" className="unit-tips" onClick={() => setTipsFor(u)} aria-label={`Tipps zu ${u.title}`}>
                <IconBook size={22} />
                <span>Tipps</span>
              </button>
            </header>
            <div className="nodes">
              {u.lessons.map((l, i) => {
                const st = stateOf(l, p, cur);
                const open = sel === l.id;
                const rec = p.lessons[l.id];
                return (
                  <div
                    key={l.id}
                    className={`node-wrap${open ? ' is-open' : ''}`}
                    style={{ transform: `translateX(${OFFSETS[i % OFFSETS.length]}px)` }}
                    ref={st === 'current' ? curRef : undefined}
                  >
                    {st === 'current' && !open && <div className="node-bubble">Start</div>}
                    <button
                      type="button"
                      className={`node node-${st}`}
                      onClick={() => setSel(open ? null : l.id)}
                      aria-label={`Lektion ${i + 1}${st === 'done' ? ', abgeschlossen' : st === 'locked' ? ', gesperrt' : ', aktuell'}`}
                      aria-expanded={open}
                    >
                      {st === 'done' ? <IconCheck size={32} /> : st === 'locked' ? <IconLock size={28} /> : <IconStar size={34} />}
                    </button>
                    {open && (
                      <div className={`pop pop-${st}`} role="dialog" aria-label={`Lektion ${i + 1}`}>
                        <div className="pop-t">{u.title}</div>
                        <div className="pop-s">
                          Lektion {i + 1} von {u.lessons.length} · {l.pool.length + (l.extra ? 1 : 0)} Aufgaben
                          {rec ? ` · beste Runde ${Math.round(rec.acc * 100)} %` : ''}
                        </div>
                        {st === 'locked' ? (
                          <>
                            <p className="pop-x">Noch gesperrt – mach erst die Lektionen davor. Du kannst trotzdem schon üben.</p>
                            <Btn variant="ghost" block onClick={() => onStart(l)}>
                              Trotzdem starten
                            </Btn>
                          </>
                        ) : (
                          <Btn variant={st === 'done' ? 'ghost' : 'inverse'} block onClick={() => onStart(l)}>
                            {st === 'done' ? 'Nochmal üben  +10 XP' : 'Start  +10 XP'}
                          </Btn>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
              <div className={`unit-end${done === u.lessons.length ? ' is-done' : ''}`} aria-hidden="true">
                <IconTrophy size={30} />
              </div>
            </div>
          </section>
        );
      })}
      <div className="path-end">
        <p>
          <b>Weiter geht’s bald:</b> T-Konten, Rechnen und Probeklausuren gibt es vorerst im{' '}
          <a href="./klassisch.html">klassischen Trainer</a>.
        </p>
      </div>
      {tipsFor && (
        <Modal onClose={() => setTipsFor(null)} wide>
          <TipsView unit={tipsFor} />
          <div className="modal-a">
            <Btn block onClick={() => setTipsFor(null)}>
              Verstanden
            </Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}
