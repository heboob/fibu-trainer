/**
 * Notenberechnung nach der landesweiten Punkte- und Notenskala der DHBW,
 * Studienbereich Wirtschaft (Tabellen vom 05.07.2022).
 *
 * Aus der Tabelle abgeleitet (gilt fuer jede Gesamtpunktzahl):
 *  - Schritt u = Gesamtpunkte / 60 (bei 60 Punkten 1 Punkt, bei 100 Punkten 1,67 Punkte)
 *  - ab 50 %: Note = 1,0 + 0,1 je volle u unter der Hoechstpunktzahl -> 100 % = 1,0, genau 50 % = 4,0
 *  - unter 50 %: 4,1 bis 4,9 (nicht bestanden), ab einem Drittel der Punkte oder weniger 5,0
 */
export interface Grade {
  /** z. B. 2.3 */
  value: number;
  /** z. B. "2,3" */
  text: string;
  passed: boolean;
}

const EPS = 1e-9;

export function dhbwGrade(points: number, max: number): Grade {
  if (max <= 0) return { value: 5, text: '5,0', passed: false };
  const p = Math.max(0, Math.min(points, max));
  const u = max / 60;
  let value: number;
  if (p >= max / 2 - EPS) {
    const steps = Math.floor((max - p) / u + EPS);
    value = 1 + 0.1 * Math.min(30, steps);
  } else {
    const k = Math.max(1, Math.floor((max / 2 - p) / u + EPS));
    value = k >= 10 ? 5 : 4 + 0.1 * k;
  }
  value = Math.round(value * 10) / 10;
  return { value, text: value.toFixed(1).replace('.', ','), passed: value <= 4 };
}
