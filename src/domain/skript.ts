/**
 * T-Konten-Aufgaben aus dem Skript (Folie 65–167), Zahlen wie im DHBW-T-Konten-Trainer.
 * Jeder Schritt hat einen Buchungssatz: erst bilden, dann in die Konten eintragen.
 */
import type { A4Step, A4Task } from './tkonto';
import type { Row, Side } from './types';

type R = Row[];
/** [Text, Soll, Haben] */
type Gf = [string, R, R];
/** [Text, Soll, Haben, Phase] */
type Ab = [string, R, R, 'ab' | 'guv'];

interface Def {
  id: string;
  cat: string;
  t: string;
  sub: string;
  ctx: string;
  /** Anfangsbestaende (selbst eintragen) */
  ab?: [string, Side, number][];
  /** schon vorhandene Eintraege (Summen, GuV-Posten) – stehen von Anfang an im Konto */
  pre?: [string, Side, number, string][];
  gf: Gf[];
  close?: Ab[];
  sb: [string, number][];
  gew?: number;
  abl?: string[];
}

const C1 = 'FiBu 1 · Bestandskonten';
const C2 = 'FiBu 2 · Erfolgskonten, Umsatzsteuer, Bestandsveränderungen';
const C3 = 'FiBu 3 · Beschaffung und Absatz';
const C4 = 'FiBu 4 · Privatkonto';

const AUFW = 'Schließen Sie alle Aufwandskonten über das GuV-Konto ab.';
const ERTR = 'Schließen Sie alle Ertragskonten über das GuV-Konto ab.';
const GEWINN = 'Schließen Sie das GuV-Konto ab: Der Gewinn geht auf das Eigenkapitalkonto.';
const PRIVAT = 'Schließen Sie das Privatkonto über das Eigenkapitalkonto ab.';

const DEFS: Def[] = [
  {
    id: 'S65',
    cat: C1,
    t: 'Folie 65–68 · Robert Maier e. K.',
    sub: 'Bestandskonten eröffnen, fünf Geschäftsfälle buchen, Salden ins Schlussbilanzkonto.',
    ctx: 'Eröffnen Sie die Bestandskonten, buchen Sie die Geschäftsfälle und schließen Sie die Konten über das Schlussbilanzkonto ab (ohne Umsatzsteuer).',
    ab: [
      ['0800', 'S', 270000],
      ['2000', 'S', 60000],
      ['2400', 'S', 85000],
      ['2800', 'S', 75000],
      ['3000', 'H', 320000],
      ['4250', 'H', 102000],
      ['4400', 'H', 68000],
    ],
    gf: [
      ['Wir kaufen eine EDV-Anlage und bezahlen 20.000 € per Banküberweisung.', [['0800', 20000]], [['2800', 20000]]],
      ['Wir kaufen Rohstoffe für 15.000 € auf Ziel.', [['2000', 15000]], [['4400', 15000]]],
      ['Ein Kunde bezahlt eine bereits gebuchte Rechnung über 14.000 € per Banküberweisung.', [['2800', 14000]], [['2400', 14000]]],
      ['Wir bezahlen eine bereits gebuchte Lieferantenrechnung über 3.000 € per Banküberweisung.', [['4400', 3000]], [['2800', 3000]]],
      ['Eine Verbindlichkeit über 18.000 € gegenüber einem Lieferanten wird in ein Darlehen umgewandelt.', [['4400', 18000]], [['4250', 18000]]],
    ],
    sb: [
      ['0800', 290000],
      ['2000', 75000],
      ['2400', 71000],
      ['2800', 66000],
      ['3000', 320000],
      ['4250', 120000],
      ['4400', 62000],
    ],
    abl: ['Die Buchbestände stimmen mit der Inventur überein.'],
  },
  {
    id: 'S84',
    cat: C2,
    t: 'Folie 84–85 · Metallwerk M. Gruppe e. K.',
    sub: 'Eröffnung, acht Geschäftsfälle auf Bestands- und Erfolgskonten, Abschluss über GuV und SBK.',
    ctx: 'Eröffnen Sie die Konten, buchen Sie die Geschäftsfälle und schließen Sie über GuV-Konto und Schlussbilanzkonto ab (ohne Umsatzsteuer).',
    ab: [
      ['0800', 'S', 380000],
      ['2000', 'S', 120000],
      ['2400', 'S', 57000],
      ['2800', 'S', 143000],
      ['3000', 'H', 400000],
      ['4250', 'H', 231000],
      ['4400', 'H', 69000],
    ],
    gf: [
      ['Wir kaufen Breitstahlband (Rohstoffe) für 240.000 € auf Ziel.', [['2000', 240000]], [['4400', 240000]]],
      ['In der Fertigung werden Rohstoffe für 265.000 € verbraucht.', [['6000', 265000]], [['2000', 265000]]],
      ['Wir überweisen Gehälter über 120.000 €.', [['6300', 120000]], [['2800', 120000]]],
      ['Wir verkaufen Gehäuse (eigene Erzeugnisse) für 454.000 € auf Ziel.', [['2400', 454000]], [['5000', 454000]]],
      ['Wir überweisen die Miete über 15.000 €.', [['6700', 15000]], [['2800', 15000]]],
      ['Die Bank schreibt uns 2.700 € Zinsen gut.', [['2800', 2700]], [['5710', 2700]]],
      ['Auf unserem Bankkonto gehen 23.300 € Vermittlungsprovision ein.', [['2800', 23300]], [['5410', 23300]]],
      ['Ein Kunde bezahlt eine Rechnung über 11.500 € per Banküberweisung.', [['2800', 11500]], [['2400', 11500]]],
    ],
    close: [
      [AUFW, [['8020', 400000]], [['6000', 265000], ['6300', 120000], ['6700', 15000]], 'guv'],
      [ERTR, [['5000', 454000], ['5710', 2700], ['5410', 23300]], [['8020', 480000]], 'guv'],
      [GEWINN, [['8020', 80000]], [['3000', 80000]], 'guv'],
    ],
    sb: [
      ['0800', 380000],
      ['2000', 95000],
      ['2400', 499500],
      ['2800', 45500],
      ['3000', 480000],
      ['4250', 231000],
      ['4400', 309000],
    ],
    gew: 80000,
    abl: ['Die Buchbestände stimmen mit der Inventur überein.'],
  },
  {
    id: 'S100',
    cat: C2,
    t: 'Folie 100 · Umsatzsteuer-Abschluss (Zahllast)',
    sub: 'Vorsteuer und Umsatzsteuer zum 31.12. verrechnen, die Zahllast ins Schlussbilanzkonto.',
    ctx: 'Zum 31. Dezember stehen in den Konten schon die Summen des Jahres. Verrechnen Sie Vorsteuer und Umsatzsteuer und schließen Sie ab.',
    pre: [
      ['2600', 'S', 330000, 'Summe'],
      ['2600', 'H', 300000, 'Summe'],
      ['4800', 'S', 620000, 'Summe'],
      ['4800', 'H', 700000, 'Summe'],
    ],
    gf: [],
    close: [['Verrechnen Sie die Vorsteuer mit der Umsatzsteuer: Der Saldo der Vorsteuer wird auf das Umsatzsteuerkonto umgebucht.', [['4800', 30000]], [['2600', 30000]], 'ab']],
    sb: [['4800', 50000]],
    abl: ['Vorsteuer: Soll 330.000 €, Haben 300.000 €.', 'Umsatzsteuer: Soll 620.000 €, Haben 700.000 €.'],
  },
  {
    id: 'S101',
    cat: C2,
    t: 'Folie 101 · Umsatzsteuer-Abschluss (Vorsteuerüberhang)',
    sub: 'Vorsteuer und Umsatzsteuer verrechnen, den Vorsteuerüberhang ins Schlussbilanzkonto.',
    ctx: 'Zum 31. Dezember stehen in den Konten schon die Summen des Jahres. Verrechnen Sie Vorsteuer und Umsatzsteuer und schließen Sie ab.',
    pre: [
      ['2600', 'S', 550000, 'Summe'],
      ['2600', 'H', 460000, 'Summe'],
      ['4800', 'S', 830000, 'Summe'],
      ['4800', 'H', 870000, 'Summe'],
    ],
    gf: [],
    close: [['Verrechnen Sie die Umsatzsteuer mit der Vorsteuer: Der Saldo der Umsatzsteuer wird auf das Vorsteuerkonto umgebucht.', [['4800', 40000]], [['2600', 40000]], 'ab']],
    sb: [['2600', 50000]],
    abl: ['Vorsteuer: Soll 550.000 €, Haben 460.000 €.', 'Umsatzsteuer: Soll 830.000 €, Haben 870.000 €.'],
  },
  {
    id: 'S105',
    cat: C2,
    t: 'Folie 105–106 · Bestandsveränderungen (Beispiel)',
    sub: 'Bestandsveränderungen buchen, über die GuV abschließen, Erfolg ermitteln.',
    ctx: 'Im GuV-Konto stehen schon Aufwendungen von 700.000 € und Umsatzerlöse von 760.000 €. Buchen Sie die Bestandsveränderungen und ermitteln Sie den Erfolg.',
    ab: [['2200', 'S', 10000]],
    pre: [
      ['8020', 'S', 700000, 'Aufwendungen'],
      ['8020', 'H', 760000, 'Umsatzerlöse'],
    ],
    gf: [],
    close: [
      ['Buchen Sie die Bestandsveränderung bei den fertigen Erzeugnissen.', [['5200', 8000]], [['2200', 8000]], 'ab'],
      ['Buchen Sie die Bestandsveränderung bei den unfertigen Erzeugnissen.', [['2100', 48000]], [['5200', 48000]], 'ab'],
      ['Schließen Sie das Konto Bestandsveränderungen über das GuV-Konto ab.', [['5200', 40000]], [['8020', 40000]], 'guv'],
      [GEWINN, [['8020', 100000]], [['3000', 100000]], 'guv'],
    ],
    sb: [
      ['2200', 2000],
      ['2100', 48000],
    ],
    gew: 100000,
    abl: ['Schlussbestand fertige Erzeugnisse laut Inventur: 2.000 € (Anfangsbestand 10.000 €).', 'Schlussbestand unfertige Erzeugnisse laut Inventur: 48.000 € (Anfangsbestand 0 €).'],
  },
  {
    id: 'S107',
    cat: C2,
    t: 'Folie 107–108 · Bestandsveränderungen, Aufgabe 1',
    sub: 'Bestandsmehrungen bei unfertigen und fertigen Erzeugnissen, Erfolg ermitteln.',
    ctx: 'Im GuV-Konto stehen schon Aufwendungen von 85.000 € und Umsatzerlöse von 120.000 €.',
    ab: [
      ['2100', 'S', 12000],
      ['2200', 'S', 18000],
    ],
    pre: [
      ['8020', 'S', 85000, 'Aufwendungen'],
      ['8020', 'H', 120000, 'Umsatzerlöse'],
    ],
    gf: [],
    close: [
      ['Buchen Sie die Bestandsveränderung bei den unfertigen Erzeugnissen.', [['2100', 4000]], [['5200', 4000]], 'ab'],
      ['Buchen Sie die Bestandsveränderung bei den fertigen Erzeugnissen.', [['2200', 8000]], [['5200', 8000]], 'ab'],
      ['Schließen Sie das Konto Bestandsveränderungen über das GuV-Konto ab.', [['5200', 12000]], [['8020', 12000]], 'guv'],
      [GEWINN, [['8020', 47000]], [['3000', 47000]], 'guv'],
    ],
    sb: [
      ['2100', 16000],
      ['2200', 26000],
    ],
    gew: 47000,
    abl: ['Schlussbestand unfertige Erzeugnisse: 16.000 €.', 'Schlussbestand fertige Erzeugnisse: 26.000 €.'],
  },
  {
    id: 'S110',
    cat: C2,
    t: 'Folie 110–111 · Bestandsveränderungen, Aufgabe 2',
    sub: 'Bestandsminderungen buchen und den Erfolg ermitteln.',
    ctx: 'Im GuV-Konto stehen schon Aufwendungen von 62.840 € und Umsatzerlöse von 96.920 €.',
    ab: [
      ['2100', 'S', 10200],
      ['2200', 'S', 22400],
    ],
    pre: [
      ['8020', 'S', 62840, 'Aufwendungen'],
      ['8020', 'H', 96920, 'Umsatzerlöse'],
    ],
    gf: [],
    close: [
      ['Buchen Sie die Bestandsveränderung bei den unfertigen Erzeugnissen.', [['5200', 2200]], [['2100', 2200]], 'ab'],
      ['Buchen Sie die Bestandsveränderung bei den fertigen Erzeugnissen.', [['5200', 12200]], [['2200', 12200]], 'ab'],
      ['Schließen Sie das Konto Bestandsveränderungen über das GuV-Konto ab.', [['8020', 14400]], [['5200', 14400]], 'guv'],
      [GEWINN, [['8020', 19680]], [['3000', 19680]], 'guv'],
    ],
    sb: [
      ['2100', 8000],
      ['2200', 10200],
    ],
    gew: 19680,
    abl: ['Schlussbestand unfertige Erzeugnisse: 8.000 €.', 'Schlussbestand fertige Erzeugnisse: 10.200 €.'],
  },
  {
    id: 'S123',
    cat: C3,
    t: 'Folie 123–124 · Toni Tin e. Kfm. (bestandsorientiert)',
    sub: 'Werkstoffeinkauf, Verbrauch, Inventurdifferenz und Abschluss.',
    ctx: 'Der Dosenhersteller Toni Tin bucht Werkstoffeinkäufe bestandsorientiert.',
    gf: [
      ['Wir kaufen 10 t Stahlblech (Rohstoffe) auf Ziel: 8.925 € brutto inklusive 19 % Umsatzsteuer.', [['2000', 7500], ['2600', 1425]], [['4400', 8925]]],
      ['Für die Produktion wird Stahlblech für 2.000 € aus dem Lager entnommen.', [['6000', 2000]], [['2000', 2000]]],
      ['Eine zweite Entnahme aus dem Lager: Stahlblech für 4.000 €.', [['6000', 4000]], [['2000', 4000]]],
    ],
    close: [
      ['Laut Inventur sind am Jahresende nur noch 500 € Stahlblech vorhanden. Buchen Sie die Differenz zum Buchbestand als Verbrauch.', [['6000', 1000]], [['2000', 1000]], 'ab'],
      ['Schließen Sie das Konto 6000 Aufwendungen für Rohstoffe über das GuV-Konto ab.', [['8020', 7000]], [['6000', 7000]], 'guv'],
    ],
    sb: [
      ['2000', 500],
      ['2600', 1425],
      ['4400', 8925],
    ],
    abl: ['Inventur zum Jahresende: Stahlblech im Wert von 500 €.'],
  },
  {
    id: 'S128',
    cat: C3,
    t: 'Folie 128–129 · Bezugskosten über Unterkonto 2001',
    sub: 'Eingangsrechnung mit Bezugskosten und Umbuchung am Monatsende.',
    ctx: 'Werkstoffeinkäufe werden bestandsorientiert gebucht, Bezugskosten zuerst auf dem Unterkonto 2001.',
    gf: [
      [
        'Eingangsrechnung für Rohstoffe auf Ziel: 44.000 € + Verpackung und Transport 2.000 € = 46.000 € netto + 19 % Umsatzsteuer 8.740 € = 54.740 €.',
        [['2000', 44000], ['2001', 2000], ['2600', 8740]],
        [['4400', 54740]],
      ],
    ],
    close: [['Am Monatsende werden die Bezugskosten auf das Rohstoffkonto umgebucht.', [['2000', 2000]], [['2001', 2000]], 'ab']],
    sb: [
      ['2000', 46000],
      ['2600', 8740],
      ['4400', 54740],
    ],
  },
  {
    id: 'S133',
    cat: C3,
    t: 'Folie 133–135 · Beschaffung: nachträglicher Preisnachlass',
    sub: 'Zieleinkauf, 20 % Nachlass wegen Mängelrüge über Unterkonto 2002, Abschluss.',
    ctx: 'Werkstoffeinkäufe werden bestandsorientiert gebucht, Nachlässe zuerst auf dem Unterkonto 2002.',
    gf: [
      ['Wir kaufen Rohstoffe auf Ziel: 3.000 € netto + 570 € Umsatzsteuer = 3.570 €.', [['2000', 3000], ['2600', 570]], [['4400', 3570]]],
      ['Wegen unserer Mängelrüge gewährt uns der Lieferant 20 % Preisnachlass: 600 € netto + 114 € Umsatzsteuer = 714 €.', [['4400', 714]], [['2002', 600], ['2600', 114]]],
    ],
    close: [['Am Periodenende wird das Unterkonto 2002 Nachlässe auf das Rohstoffkonto umgebucht.', [['2002', 600]], [['2000', 600]], 'ab']],
    sb: [
      ['2000', 2400],
      ['2600', 456],
      ['4400', 2856],
    ],
  },
  {
    id: 'S136',
    cat: C3,
    t: 'Folie 136–138 · Lieferantenskonto (Metallwerk Hein)',
    sub: 'Zieleinkauf, Zahlung nach 8 Tagen mit 2 % Skonto, Umbuchung des Nachlasses.',
    ctx: 'Werkstoffeinkäufe werden bestandsorientiert gebucht, Skonti zuerst auf dem Unterkonto 2002.',
    gf: [
      ['Wir kaufen Rohstoffe auf Ziel: 10.000 € netto + 1.900 € Umsatzsteuer = 11.900 €.', [['2000', 10000], ['2600', 1900]], [['4400', 11900]]],
      ['Nach 8 Tagen bezahlen wir die Rechnung per Banküberweisung und ziehen 2 % Skonto ab.', [['4400', 11900]], [['2800', 11662], ['2002', 200], ['2600', 38]]],
    ],
    close: [['Buchen Sie den Nachlass (Skonto) vom Unterkonto 2002 auf das Rohstoffkonto um.', [['2002', 200]], [['2000', 200]], 'ab']],
    sb: [
      ['2000', 9800],
      ['2600', 1862],
    ],
  },
  {
    id: 'S140',
    cat: C3,
    t: 'Folie 140–141 · Aufwandsorientiert, Beispiel 1 (Mehrung)',
    sub: 'Einkauf direkt als Aufwand, am Jahresende Bestandsmehrung buchen.',
    ctx: 'Werkstoffeinkäufe werden aufwandsorientiert gebucht: Der Einkauf geht direkt auf das Aufwandskonto.',
    ab: [['2000', 'S', 50000]],
    gf: [['Wir kaufen Rohstoffe auf Ziel: 200.000 € netto + 38.000 € Umsatzsteuer = 238.000 €.', [['6000', 200000], ['2600', 38000]], [['4400', 238000]]]],
    close: [
      ['Laut Inventur beträgt der Schlussbestand an Rohstoffen 70.000 € (Anfangsbestand 50.000 €). Buchen Sie die Bestandsveränderung.', [['2000', 20000]], [['6000', 20000]], 'ab'],
      ['Schließen Sie das Konto 6000 Aufwendungen für Rohstoffe über das GuV-Konto ab.', [['8020', 180000]], [['6000', 180000]], 'guv'],
    ],
    sb: [
      ['2000', 70000],
      ['2600', 38000],
      ['4400', 238000],
    ],
    abl: ['Schlussbestand Rohstoffe laut Inventur: 70.000 €.'],
  },
  {
    id: 'S142',
    cat: C3,
    t: 'Folie 142–143 · Aufwandsorientiert, Beispiel 2 (Minderung)',
    sub: 'Einkauf direkt als Aufwand, am Jahresende Bestandsminderung buchen.',
    ctx: 'Werkstoffeinkäufe werden aufwandsorientiert gebucht: Der Einkauf geht direkt auf das Aufwandskonto.',
    ab: [['2000', 'S', 50000]],
    gf: [['Wir kaufen Rohstoffe auf Ziel: 200.000 € netto + 38.000 € Umsatzsteuer = 238.000 €.', [['6000', 200000], ['2600', 38000]], [['4400', 238000]]]],
    close: [
      ['Laut Inventur beträgt der Schlussbestand an Rohstoffen 10.000 € (Anfangsbestand 50.000 €). Buchen Sie die Bestandsveränderung.', [['6000', 40000]], [['2000', 40000]], 'ab'],
      ['Schließen Sie das Konto 6000 Aufwendungen für Rohstoffe über das GuV-Konto ab.', [['8020', 240000]], [['6000', 240000]], 'guv'],
    ],
    sb: [
      ['2000', 10000],
      ['2600', 38000],
      ['4400', 238000],
    ],
    abl: ['Schlussbestand Rohstoffe laut Inventur: 10.000 €.'],
  },
  {
    id: 'S155',
    cat: C3,
    t: 'Folie 155–156 · Absatz: nachträglicher Preisnachlass',
    sub: 'Ausgangsrechnung, 20 % Nachlass über Konto 5001, Abschluss am Periodenende.',
    ctx: 'Nachlässe an Kunden werden zuerst auf dem Unterkonto 5001 Erlösberichtigungen gebucht.',
    gf: [
      ['Wir verkaufen eigene Erzeugnisse auf Ziel: 10.000 € netto + 1.900 € Umsatzsteuer = 11.900 €.', [['2400', 11900]], [['5000', 10000], ['4800', 1900]]],
      ['Wegen einer Mängelrüge gewähren wir dem Kunden nachträglich 20 % Preisnachlass: 2.000 € netto + 380 € Umsatzsteuer.', [['5001', 2000], ['4800', 380]], [['2400', 2380]]],
    ],
    close: [
      ['Schließen Sie das Unterkonto 5001 Erlösberichtigungen über das Konto 5000 Umsatzerlöse ab.', [['5000', 2000]], [['5001', 2000]], 'ab'],
      ['Schließen Sie das Konto 5000 Umsatzerlöse über das GuV-Konto ab.', [['5000', 8000]], [['8020', 8000]], 'guv'],
    ],
    sb: [
      ['2400', 9520],
      ['4800', 1520],
    ],
  },
  {
    id: 'S157',
    cat: C3,
    t: 'Folie 157–158 · Absatz: Kundenskonto (2 %)',
    sub: 'Zielverkauf, Zahlungseingang mit 2 % Skonto, Abschluss von Konto 5001.',
    ctx: 'Skonti an Kunden werden zuerst auf dem Unterkonto 5001 Erlösberichtigungen gebucht.',
    gf: [
      ['Wir verkaufen eigene Erzeugnisse auf Ziel: 15.000 € netto + 2.850 € Umsatzsteuer = 17.850 €.', [['2400', 17850]], [['5000', 15000], ['4800', 2850]]],
      ['Der Kunde überweist den Rechnungsbetrag und zieht 2 % Skonto ab.', [['2800', 17493], ['5001', 300], ['4800', 57]], [['2400', 17850]]],
    ],
    close: [
      ['Schließen Sie das Unterkonto 5001 Erlösberichtigungen über das Konto 5000 Umsatzerlöse ab.', [['5000', 300]], [['5001', 300]], 'ab'],
      ['Schließen Sie das Konto 5000 Umsatzerlöse über das GuV-Konto ab.', [['5000', 14700]], [['8020', 14700]], 'guv'],
    ],
    sb: [['4800', 2793]],
  },
  {
    id: 'S163',
    cat: C4,
    t: 'Folie 163 · Privatkonto: Fabrikant Klein',
    sub: 'Barentnahme, Einlage eines Grundstücks, Abschluss von Privatkonto, GuV und Eigenkapital.',
    ctx: 'Im GuV-Konto stehen schon Aufwendungen von 410.000 € und Erträge von 460.000 €.',
    ab: [['3000', 'H', 200000]],
    pre: [
      ['8020', 'S', 410000, 'Aufwendungen'],
      ['8020', 'H', 460000, 'Erträge'],
    ],
    gf: [
      ['Fabrikant Klein entnimmt der Geschäftskasse 20.000 € für private Zwecke.', [['3001', 20000]], [['2880', 20000]]],
      ['Klein bringt ein Grundstück mit einem Zeitwert von 100.000 € in das Betriebsvermögen ein.', [['0500', 100000]], [['3001', 100000]]],
    ],
    close: [
      [PRIVAT, [['3001', 80000]], [['3000', 80000]], 'ab'],
      [GEWINN, [['8020', 50000]], [['3000', 50000]], 'guv'],
    ],
    sb: [['3000', 330000]],
    gew: 50000,
  },
  {
    id: 'S165',
    cat: C4,
    t: 'Folie 165–167 · Privatkonto: Möbelwerke W. Kurz e. K.',
    sub: 'Sachentnahme, private Überweisung, private Kfz-Nutzung, Steuererstattung und Abschluss.',
    ctx: 'Buchen Sie die Geschäftsfälle der Möbelwerke W. Kurz e. K. und schließen Sie Privatkonto und Entnahmekonto ab.',
    gf: [
      ['W. Kurz entnimmt ein Möbelstück aus eigener Herstellung für private Zwecke: Herstellungswert 600 € + 19 % Umsatzsteuer.', [['3001', 714]], [['5420', 600], ['4800', 114]]],
      ['W. Kurz bezahlt den Kleinwagen seiner Tochter (14.000 €) per Überweisung vom Geschäftskonto.', [['3001', 14000]], [['2800', 14000]]],
      ['Herr Kurz nutzt das Geschäftsfahrzeug auch privat: 25 % von 12.000 € Gesamtkosten = 3.000 € + 19 % Umsatzsteuer.', [['3001', 3570]], [['5420', 3000], ['4800', 570]]],
      ['Auf dem Geschäftsbankkonto geht für Herrn Kurz eine Erstattung von Einkommen- und Kirchensteuer über 12.800 € ein.', [['2800', 12800]], [['3001', 12800]]],
    ],
    close: [
      [PRIVAT, [['3000', 5484]], [['3001', 5484]], 'ab'],
      ['Schließen Sie das Konto 5420 Entnahme von Gegenständen und sonstigen Leistungen über das GuV-Konto ab.', [['5420', 3600]], [['8020', 3600]], 'guv'],
    ],
    sb: [],
  },
];

const li = (xs: string[]) => `<ol class="gf">${xs.map((x) => `<li>${x}</li>`).join('')}</ol>`;

function build(d: Def): A4Task {
  const steps: A4Step[] = [
    ...d.gf.map(([q, S, H], i): A4Step => ({ ph: 'gf', l: `Geschäftsfall (${i + 1})`, q: `(${i + 1}) ${q}`, S, H })),
    ...(d.close ?? []).map(([q, S, H, ph]): A4Step => ({ ph, l: q, q, S, H })),
  ];
  return {
    id: d.id,
    t: d.t,
    m: '',
    cat: d.cat,
    sub: d.sub,
    ctx: d.ctx,
    gf: d.gf.length ? li(d.gf.map(([q]) => q)) : '',
    acc: [...(d.ab ?? []).map(([k, s, v]) => ({ k, s, v })), ...(d.pre ?? []).map(([k, s, v, l]) => ({ k, s, v, l, pre: true }))],
    steps,
    sb: d.sb.map(([k, v]) => ({ k, v })),
    gew: d.gew,
    abl: d.abl ?? [],
  };
}

export const SKRIPT_TASKS: A4Task[] = DEFS.map(build);
