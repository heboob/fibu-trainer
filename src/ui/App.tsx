import { useEffect, useState } from 'react';
import type { Lesson } from '../engine/course';
import { UNIT_BY_ID } from '../engine/course';
import { dueIds, streakOf, useProgress, xpToday } from '../store/progress';
import { Btn, ProgressBar } from './common';
import { ExamScreen, KlausurenScreen } from './Exams';
import { IconBolt, IconChart, IconExam, IconFlame, IconGear, IconGrid, IconPath, IconRepeat, Logo } from './icons';
import { LessonScreen, type SessionSpec } from './Lesson';
import { MoreScreen } from './More';
import { PathScreen, currentLesson } from './Path';
import { ReviewScreen } from './Review';
import { StatsScreen } from './Stats';
import { TKontoScreen } from './TKonto';
import { applyTheme } from './theme';
import { TopicsScreen, type PracticeFn } from './Topics';

type Tab = 'learn' | 'topics' | 'exams' | 'review' | 'stats' | 'more';

const TABS: { id: Tab; label: string; Icon: typeof IconPath }[] = [
  { id: 'learn', label: 'Lernen', Icon: IconPath },
  { id: 'topics', label: 'Themen', Icon: IconGrid },
  { id: 'exams', label: 'Klausuren', Icon: IconExam },
  { id: 'review', label: 'Wiederholen', Icon: IconRepeat },
  { id: 'stats', label: 'Statistik', Icon: IconChart },
];
/** Seitenleiste am PC: alle Reiter plus Einstellungen; am Handy liegen die Einstellungen oben rechts. */
const SIDE_TABS = [...TABS, { id: 'more' as Tab, label: 'Mehr', Icon: IconGear }];

export function App() {
  const p = useProgress();
  const [tab, setTab] = useState<Tab>('learn');
  const [session, setSession] = useState<SessionSpec | null>(null);
  const [a4, setA4] = useState<string | null>(null);
  const [exam, setExam] = useState(false);
  const streak = streakOf(p);
  const due = dueIds(p).length;
  const today = xpToday(p);
  const goal = p.settings.goal;

  const startLesson = (l: Lesson) => setSession({ kind: 'lesson', lesson: l });
  const startReview = (ids: string[], title: string) => setSession({ kind: 'review', ids, title });
  const startPractice: PracticeFn = (ids, title, extra) => setSession({ kind: 'practice', ids, title, extra });

  const go = (t: Tab) => {
    setTab(t);
    window.scrollTo({ top: 0 });
  };

  const cur = currentLesson(p);
  const theme = p.settings.theme ?? 'system';
  useEffect(() => applyTheme(theme), [theme]);

  return (
    <div className={`app${session || a4 || exam ? ' has-lesson' : ''}`}>
      <nav className="side" aria-label="Hauptnavigation">
        <div className="brand">
          <Logo size={34} />
          <span>FiBu-Trainer</span>
        </div>
        {SIDE_TABS.map(({ id, label, Icon }) => (
          <button key={id} type="button" className={`side-btn${tab === id ? ' is-on' : ''}`} onClick={() => go(id)} aria-current={tab === id ? 'page' : undefined}>
            <Icon size={26} />
            <span>{label}</span>
            {id === 'review' && due > 0 && <em className="badge">{due}</em>}
          </button>
        ))}
      </nav>

      <div className="main">
        <header className="top">
          <div className="brand brand-top">
            <Logo size={28} />
          </div>
          <div className="chips-top">
            <span className={`chip-top${streak.today ? ' c-flame' : ' is-dim'}`} title={`${streak.days} Tage Serie`}>
              <IconFlame size={22} className={streak.days ? 'is-lit' : undefined} />
              {streak.days}
            </span>
            <span className={`chip-top${today >= goal ? ' c-gold' : ' c-accent'}`} title="XP heute / Tagesziel">
              <IconBolt size={22} />
              {today}/{goal}
            </span>
            <button type="button" className={`chip-top${due ? ' c-accent' : ' is-dim'}`} onClick={() => go('review')} title="Fällige Wiederholungen">
              <IconRepeat size={22} />
              {due}
            </button>
            <button type="button" className={`chip-top chip-gear${tab === 'more' ? ' is-on' : ''}`} onClick={() => go('more')} title="Mehr: Einstellungen, Geräte übertragen" aria-label="Mehr: Einstellungen, Geräte übertragen">
              <IconGear size={22} />
            </button>
          </div>
        </header>

        <main className="content">
          {tab === 'learn' && <PathScreen onStart={startLesson} />}
          {tab === 'topics' && <TopicsScreen onPractice={startPractice} onOpenA4={setA4} />}
          {tab === 'exams' && <KlausurenScreen onOpen={() => setExam(true)} />}
          {tab === 'review' && <ReviewScreen onStart={startReview} />}
          {tab === 'stats' && <StatsScreen />}
          {tab === 'more' && <MoreScreen />}
        </main>
      </div>

      <aside className="rail" aria-label="Dein Tag">
        <div className="rail-card">
          <div className="rail-row">
            <IconFlame size={34} className={`${streak.today ? 'c-flame' : 'c-faint'}${streak.days ? ' is-lit' : ''}`} />
            <div>
              <b className="rail-big">{streak.days} {streak.days === 1 ? 'Tag' : 'Tage'}</b>
              <span className="rail-s">{streak.today ? 'Serie für heute gesichert.' : streak.days ? 'Lern heute, damit deine Serie hält.' : 'Mach eine Lektion, um eine Serie zu starten.'}</span>
            </div>
          </div>
        </div>
        <div className="rail-card">
          <div className="rail-h">
            <b>Tagesziel</b>
            <span>{today}/{goal} XP</span>
          </div>
          <ProgressBar value={today / goal} label="Tagesziel" />
        </div>
        <div className="rail-card">
          <div className="rail-h">
            <b>Wiederholen</b>
            <span>{due} fällig</span>
          </div>
          <Btn variant={due ? 'primary' : 'ghost'} block small disabled={!due} onClick={() => startReview(dueIds(p).slice(0, 12), 'Wiederholung')}>
            {due ? 'Jetzt wiederholen' : 'Alles erledigt'}
          </Btn>
        </div>
        {cur && tab !== 'learn' && (
          <div className="rail-card">
            <div className="rail-h">
              <b>Weiter lernen</b>
            </div>
            <p className="rail-s">{UNIT_BY_ID[cur.unitId].title} · Lektion {cur.idx + 1}</p>
            <Btn block small onClick={() => startLesson(cur)}>
              Lektion starten
            </Btn>
          </div>
        )}
      </aside>

      <nav className="tabs" aria-label="Hauptnavigation">
        {TABS.map(({ id, label, Icon }) => (
          <button key={id} type="button" className={`tab${tab === id ? ' is-on' : ''}`} onClick={() => go(id)} aria-current={tab === id ? 'page' : undefined}>
            <span className="tab-ico">
              <Icon size={26} />
              {id === 'review' && due > 0 && <em className="badge">{due}</em>}
            </span>
            <span className="tab-l">{label}</span>
          </button>
        ))}
      </nav>

      {session && <LessonScreen key={JSON.stringify(session.kind === 'lesson' ? session.lesson.id : session.ids)} spec={session} onClose={() => setSession(null)} />}
      {a4 && <TKontoScreen key={a4} taskId={a4} onClose={() => setA4(null)} />}
      {exam && <ExamScreen onClose={() => setExam(false)} />}
    </div>
  );
}
