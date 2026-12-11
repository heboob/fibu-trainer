import { UNITS } from '../engine/course';
import { isTracked } from '../engine/exercise';
import { streakOf, updateSettings, useProgress, xpToday, xpTotal } from '../store/progress';
import { dayNum, strength } from '../store/srs';
import { IconBolt, IconFlame, IconTarget, IconTrophy } from './icons';

const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
export const GOALS = [10, 20, 30, 50];

export function StatsScreen() {
  const p = useProgress();
  const s = streakOf(p);
  const today = dayNum();
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = today - 6 + i;
    const date = new Date(d * 86_400_000);
    return { d, xp: p.xp[String(d)] ?? 0, wd: WD[date.getUTCDay()] };
  });
  const maxXp = Math.max(p.settings.goal, ...week.map((w) => w.xp));
  const answered = Object.values(p.cards);
  const right = answered.filter((c) => c.b > 0).length;
  const errors = Object.entries(p.err).sort((a, b) => b[1] - a[1]).slice(0, 6);

  return (
    <div className="page">
      <h1 className="page-title">Statistik</h1>

      <div className="stat-grid">
        <div className="stat">
          <IconFlame size={28} className={`c-flame${s.days ? ' is-lit' : ''}`} />
          <div><b>{s.days}</b><span>{s.days === 1 ? 'Tag' : 'Tage'} Serie</span></div>
        </div>
        <div className="stat">
          <IconTrophy size={28} className="c-gold" />
          <div><b>{Math.max(p.best, s.days)}</b><span>Rekord</span></div>
        </div>
        <div className="stat">
          <IconBolt size={28} className="c-accent" />
          <div><b>{xpTotal(p)}</b><span>XP gesamt</span></div>
        </div>
        <div className="stat">
          <IconTarget size={28} className="c-ok" />
          <div><b>{answered.length ? Math.round((right / answered.length) * 100) : 0} %</b><span>sitzt gerade</span></div>
        </div>
      </div>

      <h2 className="sec-title">Diese Woche</h2>
      <div className="card">
        <div className="week" role="img" aria-label="XP der letzten sieben Tage">
          {week.map((w) => (
            <div key={w.d} className={`week-day${w.d === today ? ' is-today' : ''}`}>
              <div className="week-bar">
                <div className="week-goal" style={{ bottom: `${(p.settings.goal / maxXp) * 100}%` }} />
                <div className={`week-fill${w.xp >= p.settings.goal ? ' is-goal' : ''}`} style={{ height: `${(w.xp / maxXp) * 100}%` }} />
              </div>
              <div className="week-xp">{w.xp || ''}</div>
              <div className="week-l">{w.wd}</div>
            </div>
          ))}
        </div>
        <div className="goal-row">
          <span>Tagesziel</span>
          <div className="seg" role="radiogroup" aria-label="Tagesziel in XP">
            {GOALS.map((g) => (
              <button key={g} type="button" role="radio" aria-checked={p.settings.goal === g} className={p.settings.goal === g ? 'is-on' : ''} onClick={() => updateSettings({ goal: g })}>
                {g} XP
              </button>
            ))}
          </div>
        </div>
        <p className="muted small">Heute: {xpToday(p)} von {p.settings.goal} XP. Eine Lektion bringt 10 XP, fehlerfrei 15.</p>
      </div>

      <h2 className="sec-title">Fortschritt je Einheit</h2>
      <div className="card units-prog">
        {UNITS.map((u) => {
          const done = u.lessons.filter((l) => p.lessons[l.id]).length;
          const ids = u.lessons.flatMap((l) => l.pool).filter(isTracked);
          const mastery = ids.length ? ids.reduce((a, id) => a + strength(p.cards[id]), 0) / ids.length : 0;
          return (
            <div key={u.id} className="up">
              <div className="up-h">
                <span className="up-t">{u.no}. {u.title}</span>
                <span className="up-n">{done}/{u.lessons.length} Lektionen</span>
              </div>
              <div className="up-bar" title={`Gefestigt: ${Math.round(mastery * 100)} %`}>
                <div className="up-done" style={{ width: `${(done / u.lessons.length) * 100}%` }} />
                <div className="up-m" style={{ width: `${mastery * 100}%` }} />
              </div>
            </div>
          );
        })}
        <p className="muted small"><span className="lg lg-done" /> Lektionen geschafft · <span className="lg lg-m" /> im Langzeitgedächtnis</p>
      </div>

      <h2 className="sec-title">Deine häufigsten Fehler</h2>
      {errors.length ? (
        <div className="card">
          <ul className="errs">
            {errors.map(([k, n]) => (
              <li key={k}>
                <span>{k}</span>
                <b>{n}×</b>
              </li>
            ))}
          </ul>
          <p className="muted small">Darauf lohnt es sich vor der Klausur besonders zu achten.</p>
        </div>
      ) : (
        <p className="muted">Noch keine Fehler gesammelt.</p>
      )}
    </div>
  );
}
