import { Suspense, lazy, useState } from 'react';
import { resetProgress, updateSettings, useProgress, type Theme } from '../store/progress';
import { Btn, Modal } from './common';
import { IconChevron, IconExternal, IconPhone, IconQr } from './icons';
import { isIos, isStandalone, promptInstall, useCanInstall } from './install';
import { GOALS } from './Stats';

const THEMES: [Theme, string][] = [
  ['light', 'Hell'],
  ['dark', 'Dunkel'],
  ['system', 'Wie Gerät'],
];

// QR-Erzeugung und -Erkennung erst laden, wenn sie gebraucht werden.
const Transfer = lazy(() => import('./Transfer').then((m) => ({ default: m.Transfer })));

export function MoreScreen() {
  const p = useProgress();
  const s = p.settings;
  const [xfer, setXfer] = useState(false);
  const [reset, setReset] = useState(false);
  const canInstall = useCanInstall();
  const standalone = isStandalone();

  return (
    <div className="page">
      <h1 className="page-title">Mehr</h1>

      <button type="button" className="card card-link" onClick={() => setXfer(true)}>
        <span className="hero-ico"><IconQr size={26} /></span>
        <span className="hero-txt">
          <span className="hero-l"><b>Fortschritt übertragen</b></span>
          <span className="hero-s">Per QR-Code oder Datei auf Handy, Tablet oder PC mitnehmen</span>
        </span>
        <IconChevron className="muted" />
      </button>

      {!standalone && (
        <div className="card card-row">
          <span className="hero-ico"><IconPhone size={26} /></span>
          <span className="hero-txt">
            <span className="hero-l"><b>Als App installieren</b></span>
            <span className="hero-s">
              {canInstall
                ? 'Eigenes Symbol, Vollbild, funktioniert auch offline.'
                : isIos()
                  ? 'In Safari unten auf „Teilen“ tippen, dann „Zum Home-Bildschirm“.'
                  : 'Im Browser-Menü „App installieren“ bzw. „Zum Startbildschirm hinzufügen“ wählen.'}
            </span>
          </span>
          {canInstall && <Btn onClick={promptInstall}>Installieren</Btn>}
        </div>
      )}

      <h2 className="sec-title">Einstellungen</h2>
      <div className="card settings">
        <div className="set">
          <div>
            <b>Darstellung</b>
            <span>Hell, dunkel oder wie am Gerät eingestellt</span>
          </div>
          <div className="seg" role="radiogroup" aria-label="Darstellung">
            {THEMES.map(([v, l]) => (
              <button key={v} type="button" role="radio" aria-checked={(s.theme ?? 'system') === v} className={(s.theme ?? 'system') === v ? 'is-on' : ''} onClick={() => updateSettings({ theme: v })}>
                {l}
              </button>
            ))}
          </div>
        </div>
        <div className="set">
          <div>
            <b>Tagesziel</b>
            <span>XP pro Tag</span>
          </div>
          <div className="seg" role="radiogroup" aria-label="Tagesziel">
            {GOALS.map((g) => (
              <button key={g} type="button" role="radio" aria-checked={s.goal === g} className={s.goal === g ? 'is-on' : ''} onClick={() => updateSettings({ goal: g })}>
                {g}
              </button>
            ))}
          </div>
        </div>
      </div>

      <h2 className="sec-title">Noch im klassischen Trainer</h2>
      <a className="card card-link" href="./klassisch.html">
        <span className="hero-txt">
          <span className="hero-l"><b>Rechnen und Abgrenzung</b></span>
          <span className="hero-s">Abschreibung, Skonto, Umsatzsteuer und Abgrenzung mit immer neuen Zahlen gibt es noch im alten Trainer.</span>
        </span>
        <IconExternal className="muted" />
      </a>

      <div className="danger">
        <Btn variant="plain" small onClick={() => setReset(true)}>
          Fortschritt zurücksetzen
        </Btn>
      </div>

      {xfer && (
        <Modal onClose={() => setXfer(false)}>
          <Suspense fallback={<p className="muted">Lädt …</p>}>
            <Transfer onDone={() => setXfer(false)} />
          </Suspense>
        </Modal>
      )}
      {reset && (
        <Modal onClose={() => setReset(false)}>
          <h3 className="modal-t">Fortschritt zurücksetzen?</h3>
          <p className="modal-s">Alle Lektionen, XP, die Serie und die Wiederholung auf diesem Gerät werden gelöscht. Das lässt sich nicht rückgängig machen – sichere vorher eine Datei, wenn du unsicher bist.</p>
          <div className="modal-a">
            <Btn variant="ghost" block onClick={() => setReset(false)} autoFocus>
              Abbrechen
            </Btn>
            <Btn variant="bad" block onClick={() => { resetProgress(); setReset(false); }}>
              Zurücksetzen
            </Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}
