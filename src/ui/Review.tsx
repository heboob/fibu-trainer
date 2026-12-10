import { fromId } from '../engine/exercise';
import { dueIds, mistakeIds, useProgress } from '../store/progress';
import { MAX_BOX } from '../store/srs';
import { Btn } from './common';
import { IconRepeat, IconX } from './icons';

const BOX_LABEL = ['Neu/falsch', '1 Tag', '3 Tage', '1 Woche', '2 Wochen', '5 Wochen', 'sitzt'];

export function ReviewScreen({ onStart }: { onStart: (ids: string[], title: string) => void }) {
  const p = useProgress();
  const due = dueIds(p).filter((id) => fromId(id));
  const mistakes = mistakeIds(p).filter((id) => fromId(id));
  const boxes = Array.from({ length: MAX_BOX + 1 }, (_, b) => Object.values(p.cards).filter((c) => c.b === b).length);
  const max = Math.max(1, ...boxes);
  const seen = Object.keys(p.cards).length;

  return (
    <div className="page">
      <h1 className="page-title">Wiederholen</h1>
      <p className="page-sub">Aufgaben kommen wieder, kurz bevor du sie vergisst. Was du falsch hattest, kommt sofort wieder.</p>

      <div className="card card-hero">
        <div className="hero-ico"><IconRepeat size={30} /></div>
        <div className="hero-txt">
          <div className="hero-n">{due.length}</div>
          <div className="hero-l">{due.length === 1 ? 'Aufgabe ist fällig' : 'Aufgaben sind fällig'}</div>
        </div>
        <Btn disabled={!due.length} onClick={() => onStart(due.slice(0, 12), 'Wiederholung')}>
          {due.length ? `${Math.min(12, due.length)} wiederholen` : 'Alles erledigt'}
        </Btn>
      </div>

      <div className="card card-row">
        <div className="hero-ico hero-bad"><IconX size={26} /></div>
        <div className="hero-txt">
          <div className="hero-l"><b>Fehler üben</b></div>
          <div className="hero-s">{mistakes.length ? `${mistakes.length} Aufgaben, die zuletzt falsch waren` : 'Gerade keine offenen Fehler'}</div>
        </div>
        <Btn variant="ghost" disabled={!mistakes.length} onClick={() => onStart(mistakes.slice(0, 10), 'Fehler üben')}>
          Üben
        </Btn>
      </div>

      <h2 className="sec-title">Karteikasten</h2>
      {seen === 0 ? (
        <p className="muted">Noch leer – sobald du Lektionen machst, landen die Aufgaben hier.</p>
      ) : (
        <div className="boxes" role="img" aria-label="Verteilung der Aufgaben auf die Fächer">
          {boxes.map((n, b) => (
            <div key={b} className="box">
              <div className="box-bar">
                <div className={`box-fill box-${b}`} style={{ height: `${(n / max) * 100}%` }} />
              </div>
              <div className="box-n">{n}</div>
              <div className="box-l">{BOX_LABEL[b]}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
