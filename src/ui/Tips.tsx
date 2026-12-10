import type { Unit } from '../engine/course';
import { Html, Note, SolutionTable } from './common';

/** Erklaerung einer Einheit: Regeln, Tabelle, Beispiel. */
export function TipsView({ unit }: { unit: Unit }) {
  const t = unit.tips;
  return (
    <div className="tips">
      <div className="tips-kicker">Einheit {unit.no} · Tipps</div>
      <h2 className="tips-title">{unit.title}</h2>
      {t.intro && <Html className="tips-intro" html={t.intro} />}
      {t.table === 'sollhaben' && <SollHabenTable />}
      {t.table === 'grundfaelle' && <GrundfallTable />}
      <ul className="tips-rules">
        {t.rules.map((r, i) => (
          <Html key={i} as="li" html={r} />
        ))}
      </ul>
      {t.worked && <Html className="ctx" html={t.worked} />}
      {t.example && (
        <Note title="Beispiel" tone="accent">
          <p className="tips-ex">{t.example.text}</p>
          <SolutionTable S={t.example.S} H={t.example.H} />
        </Note>
      )}
    </div>
  );
}

function SollHabenTable() {
  return (
    <table className="itb">
      <thead>
        <tr>
          <th />
          <th>wird mehr</th>
          <th>wird weniger</th>
        </tr>
      </thead>
      <tbody>
        <tr><td>Aktiv</td><td>Soll</td><td>Haben</td></tr>
        <tr><td>Passiv</td><td>Haben</td><td>Soll</td></tr>
        <tr><td>Aufwand</td><td>Soll</td><td>–</td></tr>
        <tr><td>Ertrag</td><td>Haben</td><td>–</td></tr>
      </tbody>
    </table>
  );
}

function GrundfallTable() {
  return (
    <table className="itb itb-gf">
      <thead>
        <tr>
          <th>Fall</th>
          <th>Was passiert</th>
          <th>Bilanzsumme</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><b>Aktivtausch</b></td>
          <td>Ein Aktivkonto wird mehr, ein anderes weniger<small>Drucker bar gekauft: BGA mehr, Kasse weniger</small></td>
          <td>bleibt gleich</td>
        </tr>
        <tr>
          <td><b>Passivtausch</b></td>
          <td>Ein Passivkonto wird mehr, ein anderes weniger<small>Verbindlichkeit wird zu Darlehen</small></td>
          <td>bleibt gleich</td>
        </tr>
        <tr>
          <td><b>Aktiv-Passiv-Mehrung</b></td>
          <td>Aktivkonto und Passivkonto werden mehr<small>Rohstoffe auf Ziel: Rohstoffe und Verbindlichkeiten mehr</small></td>
          <td>steigt</td>
        </tr>
        <tr>
          <td><b>Aktiv-Passiv-Minderung</b></td>
          <td>Aktivkonto und Passivkonto werden weniger<small>Lieferant per Bank bezahlt: Bank und Verbindlichkeiten weniger</small></td>
          <td>sinkt</td>
        </tr>
      </tbody>
    </table>
  );
}
