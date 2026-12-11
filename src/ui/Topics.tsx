import { useEffect, useMemo, useRef, useState } from 'react';
import { UNIT_BY_ID } from '../engine/course';
import { fromId } from '../engine/exercise';
import { TOPIC_BY_ID, TOPIC_GROUPS, TOPIC_IDS, labelOf, type Topic } from '../engine/topics';
import { PRACTICE_TASKS, type A4Task } from '../domain/tkonto';

/** T-Konten-Aufgaben nach Skript-Kapitel gruppiert (Reihenfolge wie im Skript). */
const A4_GROUPS: [string, A4Task[]][] = [];
for (const t of PRACTICE_TASKS) {
  const cat = t.cat ?? 'T-Konten';
  const g = A4_GROUPS.find(([c]) => c === cat);
  if (g) g[1].push(t);
  else A4_GROUPS.push([cat, [t]]);
}
import { SOLID_BOX, pickPractice, statsOf, statusOf, useProgress, type A4State, type Stats } from '../store/progress';
import { Btn, Modal } from './common';
import { IconBook, IconChevron, IconExternal } from './icons';
import { TipsView } from './Tips';

export type PracticeFn = (ids: string[], title: string, extra?: Topic['extra']) => void;

/** Balken in drei Farben: gruen richtig, rot falsch, grau offen. */
export function StackBar({ s, big }: { s: Stats; big?: boolean }) {
  const pct = (n: number) => (s.total ? (n / s.total) * 100 : 0);
  return (
    <div className={`stack${big ? ' stack-big' : ''}`} role="img" aria-label={`${s.ok} richtig, ${s.bad} falsch, ${s.open} offen`}>
      <div className="stack-ok" style={{ width: `${pct(s.ok)}%` }} />
      <div className="stack-bad" style={{ width: `${pct(s.bad)}%` }} />
    </div>
  );
}

function Counts({ s }: { s: Stats }) {
  if (!s.ok && !s.bad)
    return (
      <div className="counts">
        <span className="cnt cnt-open">Noch nicht angefangen · {s.total} Aufgaben</span>
      </div>
    );
  return (
    <div className="counts">
      <span className="cnt cnt-ok">{s.ok} richtig</span>
      {s.bad > 0 && <span className="cnt cnt-bad">{s.bad} falsch</span>}
      <span className="cnt cnt-open">{s.open} offen</span>
    </div>
  );
}

const CLASSIC = [
  ['Rechnen und Abgrenzung', 'Abschreibung, Skonto, USt, EK-Vergleich, Abgrenzung mit immer neuen Zahlen'],
] as const;

/** Stand einer T-Konten-Aufgabe als Balken-Statistik. */
function a4Stats(st: A4State | undefined, n: number): Stats {
  const ok = st?.ok.length ?? 0;
  const bad = st?.bad.length ?? 0;
  return { ok, bad, open: Math.max(0, n - ok - bad), solid: 0, total: n };
}

export function TopicsScreen({ onPractice, onOpenA4 }: { onPractice: PracticeFn; onOpenA4: (taskId: string) => void }) {
  const p = useProgress();
  const [open, setOpen] = useState<string | null>(null);
  const all = useMemo(() => statsOf(p, TOPIC_IDS), [p]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [open]);

  if (open && TOPIC_BY_ID[open]) return <TopicDetail topic={TOPIC_BY_ID[open]} onBack={() => setOpen(null)} onPractice={onPractice} />;

  return (
    <div className="page">
      <h1 className="page-title">Themen</h1>
      <p className="page-sub">Alles auf einen Blick: was sitzt, was zuletzt falsch war und was noch offen ist. Tippe ein Thema an und üb, was du willst.</p>

      <div className="card overall">
        <div className="overall-h">
          <span className="overall-n">{all.total ? Math.round((all.ok / all.total) * 100) : 0} %</span>
          <span className="overall-l">
            richtig beantwortet
            <small>{all.solid} sitzen sicher (3× in Folge richtig)</small>
          </span>
        </div>
        <StackBar s={all} big />
        <div className="legend">
          <span><i className="lg-box lg-ok" /> richtig {all.ok}</span>
          <span><i className="lg-box lg-bad" /> falsch {all.bad}</span>
          <span><i className="lg-box lg-open" /> offen {all.open}</span>
        </div>
      </div>

      {TOPIC_GROUPS.map((g) => (
        <section key={g.title}>
          <h2 className="sec-title">{g.title}</h2>
          <div className="topic-list">
            {g.topics.map((t) => {
              const s = statsOf(p, t.ids);
              return (
                <button key={t.id} type="button" className="topic" onClick={() => setOpen(t.id)}>
                  <span className="topic-h">
                    <span className="topic-t">{t.title}</span>
                    <span className="topic-n">
                      {s.ok}/{s.total}
                    </span>
                    <IconChevron size={20} className="topic-chev" />
                  </span>
                  <StackBar s={s} />
                  <Counts s={s} />
                </button>
              );
            })}
          </div>
        </section>
      ))}

      <section>
        <h2 className="sec-title">T-Konten</h2>
        <p className="muted a4-intro">Alle T-Konten-Aufgaben aus dem Skript. Je Geschäftsfall bildest du zuerst den Buchungssatz und trägst ihn dann in die Konten ein.</p>
        {A4_GROUPS.map(([cat, list]) => (
          <div key={cat} className="a4-group">
            <h3 className="sub-title">{cat}</h3>
            <div className="topic-list">
              {list.map((t) => {
                const st = p.a4[t.id];
                const s = a4Stats(st, t.steps.length);
                const done = !!st?.sb || (!!st && st.pos >= t.steps.length && !t.sb.length);
                return (
                  <button key={t.id} type="button" className="topic" onClick={() => onOpenA4(t.id)}>
                    <span className="topic-h">
                      <span className="topic-t">{t.t}</span>
                      <span className="topic-n">{done ? 'fertig' : st?.pos ? `${st.pos}/${t.steps.length}` : ''}</span>
                      <IconChevron size={20} className="topic-chev" />
                    </span>
                    {t.sub && <span className="topic-sub">{t.sub}</span>}
                    <StackBar s={s} />
                    {st?.pos ? (
                      <div className="counts">
                        <span className="cnt cnt-ok">{s.ok} richtig</span>
                        {s.bad > 0 && <span className="cnt cnt-bad">{s.bad} falsch</span>}
                        {st.sb ? (
                          <span className={`cnt ${st.sb[0] === st.sb[1] ? 'cnt-ok' : 'cnt-bad'}`}>
                            SBK {st.sb[0]}/{st.sb[1]}
                          </span>
                        ) : (
                          !done && <span className="cnt cnt-open">{t.steps.length - st.pos} offen</span>
                        )}
                      </div>
                    ) : (
                      <div className="counts">
                        <span className="cnt cnt-open">Noch nicht angefangen · {t.steps.length} Buchungen</span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </section>

      <section>
        <h2 className="sec-title">Noch im klassischen Trainer</h2>
        <div className="topic-list">
          {CLASSIC.map(([t, sub]) => (
            <a key={t} className="topic topic-ext" href="./klassisch.html">
              <span className="topic-h">
                <span className="topic-t">{t}</span>
                <IconExternal size={18} className="topic-chev" />
              </span>
              <span className="topic-sub">{sub}</span>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}

function TopicDetail({ topic, onBack, onPractice }: { topic: Topic; onBack: () => void; onPractice: PracticeFn }) {
  const p = useProgress();
  const s = statsOf(p, topic.ids);
  const [tips, setTips] = useState(false);
  const bad = topic.ids.filter((id) => statusOf(p, id) === 'bad');
  const fresh = topic.ids.filter((id) => statusOf(p, id) === 'open');

  // Zurueck-Taste (Android/Browser) fuehrt zur Themenliste. Kommt man aus einer
  // Uebung zurueck (Verlauf landet wieder auf diesem Thema), bleibt die Ansicht offen.
  const backRef = useRef(onBack);
  backRef.current = onBack;
  useEffect(() => {
    if (history.state?.topic !== topic.id) history.pushState({ topic: topic.id }, '');
    const onPop = (e: PopStateEvent) => {
      const st = e.state as { topic?: string; lesson?: boolean } | null;
      if (!st?.topic && !st?.lesson) backRef.current();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [topic.id]);

  const back = () => {
    if (history.state?.topic) history.back();
    else onBack();
  };

  return (
    <div className="page">
      <button type="button" className="back" onClick={back}>
        <IconChevron size={20} className="back-ico" /> Alle Themen
      </button>
      <h1 className="page-title topic-title">{topic.title}</h1>
      <p className="page-sub">{topic.sub}</p>

      <div className="card">
        <StackBar s={s} big />
        <Counts s={s} />
        <p className="muted small solid">{s.solid} von {s.total} sitzen sicher</p>
        <div className="practice">
          <Btn onClick={() => onPractice(pickPractice(p, topic.ids, 10), topic.title, topic.extra)}>Üben</Btn>
          <Btn variant="ghost" disabled={!bad.length} onClick={() => onPractice(bad.slice(0, 15), `${topic.title} · Fehler`)}>
            Nur Fehler ({bad.length})
          </Btn>
          <Btn variant="ghost" disabled={!fresh.length} onClick={() => onPractice(fresh.slice(0, 10), `${topic.title} · Neu`)}>
            Nur neue ({fresh.length})
          </Btn>
          <Btn variant="ghost" onClick={() => setTips(true)}>
            <IconBook size={18} /> Tipps
          </Btn>
        </div>
      </div>

      <h2 className="sec-title">Alle Aufgaben</h2>
      <p className="muted small tasks-hint">Tippe eine Aufgabe an, um genau diese zu üben.</p>
      {topic.sections.map((sec) => (
        <div key={sec.title} className="tasks-sec">
          {topic.sections.length > 1 && <h3 className="tasks-h">{sec.title}</h3>}
          <div className="tasks">
            {sec.ids.map((id) => {
              const ex = fromId(id);
              if (!ex) return null;
              const st = statusOf(p, id);
              const solid = (p.cards[id]?.b ?? 0) >= SOLID_BOX;
              // geschuetztes Leerzeichen, damit "30.000 €" nicht umbricht
              const label = labelOf(ex).replace(/ (€|%|EUR)/g, ' $1');
              return (
                <button key={id} type="button" className={`task task-${st}`} onClick={() => onPractice([id], topic.title)}>
                  <span className="task-st">
                    {st === 'ok' ? (solid ? 'Sitzt sicher' : 'Richtig') : st === 'bad' ? 'Falsch' : 'Offen'}
                    {ex.kind === 'open' && ' · Erklären'}
                  </span>
                  <span className="task-t">{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}

      {tips && (
        <Modal onClose={() => setTips(false)} wide>
          <TipsView unit={UNIT_BY_ID[topic.tipsUnit]} />
          <div className="modal-a">
            <Btn block onClick={() => setTips(false)}>
              Verstanden
            </Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}
