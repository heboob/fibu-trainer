import type { Exercise } from '../../engine/exercise';

export interface ExProps<E extends Exercise = Exercise> {
  ex: E;
  /** Kontenbank bei Buchungssaetzen zeigen */
  bank: boolean;
  /** Gleiche Ausgangslage wie bei der Aufgabe davor (dann eingeklappt zeigen) */
  ctxSeen?: boolean;
  /** Konten fuer die Vorschlaege (z. B. die Konten einer T-Konten-Aufgabe) */
  bankAccounts?: string[];
  /** Erster Versuch ausgewertet (fuer Wiederholung und Genauigkeit). */
  onFirst: (ok: boolean, cat?: string) => void;
  /** Endergebnis steht fest (falsch -> kommt in der Lektion nochmal). */
  onFinal: (ok: boolean) => void;
  /** "Weiter" gedrueckt */
  onNext: () => void;
}
