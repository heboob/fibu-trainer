/**
 * Lesbare Aufgabentexte.
 *
 * Die Rohdaten (trainer.json) kommen 1:1 aus den Folien, Uebungen und Klausuren:
 * Belegkuerzel (ER, AR, ME, KB, BA), "lt.", Betraege ohne Euro, alte Nummerierung
 * und Verweise wie "aus Geschaeftsfall 7". In der App werden Aufgaben gemischt und
 * einzeln abgefragt – deshalb hier ganze Saetze, die fuer sich allein verstaendlich sind.
 * Betraege und Loesungen bleiben unveraendert.
 *
 * Diese Datei liegt ueber den Rohdaten, damit sie ein neues `npm run extract` uebersteht.
 */

/** Kleine Glaettungen fuer alle Texte. */
export function tidy(s: string): string {
  return s
    .replace(/(\d),-\s?(€|EUR\b)/g, '$1 €')
    .replace(/(\d)\s?EUR\b/g, '$1 €')
    .replace(/(\d)€/g, '$1 €')
    .replace(/\blt\.\s/g, 'laut ')
    .replace(/\biHV\.\s?/g, 'in Höhe von ')
    .replace(/\bzzgl\.\s/g, 'zuzüglich ')
    .replace(/\s+:/g, ':')
    .replace(/(\d)\s?%/g, '$1 %')
    .replace(/\s*\[(?:ER|AR) \d+\]/g, '');
}

/** Aufgabentexte (Lektionen, Uebungen, Klausuren) nach Aufgaben-ID. */
export const Q: Record<string, string> = {
  // Folie 58/59 – Norwegian Products GmbH
  'F58-1': 'Die Norwegian Products GmbH kauft 5 Computer und 5 Drucker und bezahlt die Rechnung über 7.000 € per Banküberweisung.',
  'F58-2': 'Die Norwegian Products GmbH will sich räumlich vergrößern und kauft ein Grundstück für 100.000 €. Der Kaufpreis ist erst in einem Monat fällig.',
  'F58-3': 'Ein Kunde bezahlt eine bereits gebuchte Rechnung (unsere Forderung) über 300.000 € in bar.',
  'F59-4': 'Damit im Geschäft nicht so viel Bargeld liegt, werden 250.000 € aus der Kasse auf das Bankkonto eingezahlt.',
  'F59-5': 'Die Norwegian Products GmbH braucht einen neuen Geschäftswagen und kauft ein Auto für 50.000 € auf Ziel.',
  'F59-6': 'Die Norwegian Products GmbH wandelt ein kurzfristiges Kontokorrentdarlehen über 12.000 € in ein langfristiges Darlehen um.',
  'F59-7': 'Wir bezahlen eine bereits gebuchte Lieferantenrechnung über 13.000 € per Banküberweisung.',
  'F63-1': 'Wir kaufen einen Drucker und bezahlen 500 € bar.',
  // Folie 66/67 – Robert Maier e. K.
  'F66-1': 'Wir kaufen eine EDV-Anlage und bezahlen die Rechnung über 20.000 € per Banküberweisung.',
  'F66-2': 'Wir kaufen Rohstoffe für 15.000 € auf Ziel.',
  'F66-3': 'Ein Kunde bezahlt eine bereits gebuchte Rechnung über 14.000 € per Banküberweisung.',
  'F67-4': 'Wir bezahlen eine bereits gebuchte Lieferantenrechnung über 3.000 € per Banküberweisung.',
  'F67-5': 'Eine Verbindlichkeit über 18.000 € gegenüber einem Lieferanten wird wie vereinbart in ein Darlehen umgewandelt.',
  // Erfolgskonten
  'F77-1': 'Für die Herstellung werden laut Materialentnahmescheinen Rohstoffe für 14.000 €, Hilfsstoffe für 1.000 € und Betriebsstoffe für 50 € verbraucht.',
  'F78-1': 'Wir überweisen Löhne über 20.000 €, Gehälter über 12.000 € und die Miete über 2.000 €.',
  'F79-1': 'Am Ende des Geschäftsjahres wird das Aufwandskonto „Löhne“ (Saldo 20.000 €) über das GuV-Konto abgeschlossen.',
  'F79-2': 'Am Ende des Geschäftsjahres wird das Ertragskonto „Umsatzerlöse für eigene Erzeugnisse“ (Saldo 80.000 €) über das GuV-Konto abgeschlossen.',
  'F81-1': 'Die Erträge sind höher als die Aufwendungen: 10.000 € Gewinn. Schließen Sie das GuV-Konto über das Eigenkapitalkonto ab.',
  'F81-2': 'Die Aufwendungen sind höher als die Erträge: 4.000 € Verlust. Schließen Sie das GuV-Konto über das Eigenkapitalkonto ab.',
  // Umsatzsteuer
  'F93-1': 'Umsatzsteuer im Einkauf: Wir kaufen Handelswaren für 100 € netto auf Ziel.\nWarenwert 100 € netto\n+ 19 % Umsatzsteuer 19 €\n= Rechnungsbetrag 119 € brutto',
  'F94-1': 'Umsatzsteuer im Verkauf: Wir verkaufen Handelswaren für 200 € netto auf Ziel.\nWarenwert 200 € netto\n+ 19 % Umsatzsteuer 38 €\n= Rechnungsbetrag 238 € brutto',
  'F95-1': 'Schließen Sie das Vorsteuerkonto über das Umsatzsteuerkonto ab.',
  'F95-2': 'Die Zahllast überweisen wir bis zum 10. des Folgemonats an das Finanzamt.',
  'F97-1': 'Schließen Sie das Umsatzsteuerkonto über das Vorsteuerkonto ab.',
  'F97-2': 'Das Finanzamt erstattet uns den Vorsteuerüberhang auf das Bankkonto.',
  // Folie 98/99 – Moebelwerke W. Kurz
  'F98-1': 'Wir kaufen Holz auf Ziel: 30.000 € netto + 5.700 € Umsatzsteuer = 35.700 €.',
  'F98-2': 'Eine Werkstatt repariert unseren LKW. Die Rechnung ist noch offen: 2.400 € netto + 456 € Umsatzsteuer = 2.856 €.',
  'F98-3': 'Wir verkaufen Schränke auf Ziel: 45.000 € netto + 8.550 € Umsatzsteuer = 53.550 €.',
  'F98-4': 'Wir verkaufen Tische, der Kunde bezahlt per Banküberweisung: 12.000 € netto + 2.280 € Umsatzsteuer = 14.280 €.',
  'F99-5': 'Wir kaufen ein Druckgerät auf Ziel: 900 € netto + 171 € Umsatzsteuer = 1.071 €.',
  'F99-6': 'Eine Fremdfirma repariert unser Betriebsgebäude. Die Rechnung ist noch offen: 15.600 € netto + 2.964 € Umsatzsteuer = 18.564 €.',
  'F99-7': 'Wir kaufen ein Fahrzeug auf Ziel: 36.500 € netto + 6.935 € Umsatzsteuer = 43.435 €.',
  'F99-8': 'Wir kaufen Lackfarbe auf Ziel: 450 € netto + 85,50 € Umsatzsteuer = 535,50 €.',
  'F100-1': 'Schritt 1: Schließen Sie das Vorsteuerkonto ab.',
  'F100-2': 'Schritt 2: Schließen Sie das Umsatzsteuerkonto ab.',
  'F101-1': 'Schritt 1: Schließen Sie das Umsatzsteuerkonto ab.',
  'F101-2': 'Schritt 2: Schließen Sie das Vorsteuerkonto ab.',
  // Bestandsveraenderungen
  'F106-2': 'Buchen Sie die Bestandsveränderung bei den fertigen Erzeugnissen.',
  'F106-4': 'Buchen Sie die Bestandsveränderung bei den unfertigen Erzeugnissen.',
  'F106-5': 'Schließen Sie das Konto Bestandsveränderungen ab.',
  'F109-1': 'Buchen Sie den Schlussbestand an unfertigen Erzeugnissen.',
  'F109-2': 'Buchen Sie die Bestandsveränderung bei den unfertigen Erzeugnissen.',
  'F109-3': 'Buchen Sie die Bestandsveränderung bei den fertigen Erzeugnissen.',
  'F109-4': 'Schließen Sie das Konto Bestandsveränderungen ab.',
  'F109-5': 'Ermitteln Sie den Erfolg: Schließen Sie das GuV-Konto ab.',
  'F112-1': 'Buchen Sie die Bestandsveränderung bei den unfertigen Erzeugnissen.',
  'F112-2': 'Buchen Sie die Bestandsveränderung bei den fertigen Erzeugnissen.',
  // Beschaffung
  'F127-1': 'Buchen Sie die Eingangsrechnung so, dass die Bezugskosten direkt auf dem Rohstoffkonto erfasst werden.',
  'F128-1': 'Buchen Sie die Eingangsrechnung so, dass die Bezugskosten zuerst auf dem Unterkonto 2001 Bezugskosten erfasst werden.',
  'F128-2': 'Am Monatsende werden die Bezugskosten auf das Rohstoffkonto umgebucht.',
  'F134-1': 'Buchen Sie den Zieleinkauf.',
  'F134-2': 'Buchen Sie die Gutschrift für die gemeldeten Mängel.',
  'F134-3': 'Buchen Sie die Umbuchung der Nachlässe.',
  'F137-1': 'Buchen Sie die Eingangsrechnung für die Rohstoffe.',
  'F137-2': 'Wir bezahlen die Rechnung nach 8 Tagen per Banküberweisung. Buchen Sie den Rechnungsausgleich.',
  'F137-3': 'Buchen Sie die Umbuchung des Nachlasses (Skonto).',
  'F140-1': 'Buchen Sie die Bestandsveränderung bei den Rohstoffen (Mehrbestand).',
  'F140-2': 'Schließen Sie das Konto 6000 Aufwendungen für Rohstoffe ab.',
  'F142-1': 'Buchen Sie die Bestandsveränderung bei den Rohstoffen (Minderbestand).',
  'F142-2': 'Schließen Sie das Konto 6000 Aufwendungen für Rohstoffe ab.',
  // Folie 145–147 (Bestands- und Aufwandsmethode, gleiche Faelle)
  ...both('F145-1', 'Wir kaufen Rohstoffe auf Ziel: 20.000 € netto + 3.800 € Umsatzsteuer.'),
  ...both('F145-2', 'Für die Rohstofflieferung bezahlen wir die Fracht bar: 800 € netto + 152 € Umsatzsteuer.'),
  ...both('F146-3', 'Wir schicken Rohstoffe an den Lieferanten zurück: 700 € netto + 133 € Umsatzsteuer.'),
  ...both('F146-4', 'Der Rohstofflieferant gewährt uns einen Preisnachlass: 600 € netto + 114 € Umsatzsteuer.'),
  ...both('F146-5', 'Wir kaufen Vorprodukte/Fremdbauteile auf Ziel: 60.000 € netto + 11.400 € Umsatzsteuer.'),
  ...both('F147-6', 'Für die Lieferung der Vorprodukte/Fremdbauteile bezahlen wir die Hausfracht bar: 200 € netto + 38 € Umsatzsteuer.'),
  ...both('F147-7', 'Wir schicken Vorprodukte/Fremdbauteile an den Lieferanten zurück: 1.500 € netto + 285 € Umsatzsteuer.'),
  ...both('F147-8', 'Der Lieferant der Vorprodukte/Fremdbauteile gewährt uns einen Nachlass: 300 € netto + 57 € Umsatzsteuer.'),
  // Aufgabe 7 – Stahltraeger
  'A7-1a': 'Wir kaufen 12 Stahlträger zu je 1.250 € auf Ziel (Listenpreis 15.000 €). Der Lieferant gewährt 10 % Sonderrabatt (1.500 €).\nNetto 13.500 € + 19 % Umsatzsteuer 2.565 € = Rechnungsbetrag 16.065 €',
  'A7-1b': 'Die Spedition stellt uns den Transport der Stahlträger in Rechnung: Verladen und Entladen 450 €, Transport 1.300 €, Versicherung 250 €.\nNetto 2.000 € + 19 % Umsatzsteuer 380 € = Rechnungsbetrag 2.380 €',
  'A7-2': 'Buchen Sie die Bezugskosten auf das Rohstoffkonto um, damit dort die vollständigen Anschaffungskosten der Stahlträger stehen.',
  // Absatz
  'F150-1': 'Die Spedition stellt uns 1.800 € netto + Umsatzsteuer für die Fracht in Rechnung. Wir bezahlen per Banküberweisung.',
  'F150-2': 'Wir verkaufen 50 Schreibtische zu je 425 € netto auf Ziel. Die verauslagten Speditionskosten von 1.800 € netto stellen wir dem Kunden mit in Rechnung.',
  'F153-1': 'Buchen Sie die Ausgangsrechnung.',
  'F153-2': 'Buchen Sie die Gutschrift an den Kunden.',
  'F156-1': 'Buchen Sie die Ausgangsrechnung.',
  'F156-2': 'Buchen Sie den gewährten Preisnachlass auf dem Unterkonto (Nettobuchung).',
  'F156-3': 'Schließen Sie das Konto 5001 Erlösberichtigungen für eigene Erzeugnisse ab.',
  'F158-1': 'Buchen Sie die Ausgangsrechnung.',
  'F158-2': 'Buchen Sie den Zahlungseingang mit Skontoabzug (Nettobuchung).',
  'F158-3': 'Buchen Sie die Umbuchung am Ende der Rechnungsperiode.',
  'F159-1': 'Wir verkaufen Fertigprodukte auf Ziel: 14.500 € netto + Transportversicherung 500 € = 15.000 € + 19 % Umsatzsteuer 2.850 € = 17.850 €.',
  'F159-2': 'Wir kaufen Verpackungsmaterial für den Versand auf Ziel: 7.500 € netto + Umsatzsteuer.',
  'F159-3': 'Unser Handelsvertreter stellt uns Verkaufsprovisionen in Rechnung: 4.500 € netto + Umsatzsteuer.',
  'F159-4': 'Der Spediteur stellt uns die Lieferung an einen Kunden in Rechnung: 650 € netto + Umsatzsteuer.',
  // Privat
  'F163-1': 'Fabrikant Klein entnimmt der Geschäftskasse 20.000 € für private Zwecke.',
  'F163-2': 'Klein bringt ein Grundstück mit einem Zeitwert von 100.000 € in das Betriebsvermögen ein.',
  'F163-3': 'Schließen Sie das Privatkonto ab (Entnahmen 20.000 €, Einlagen 100.000 €).',
  'F165-1': 'W. Kurz entnimmt ein Möbelstück aus eigener Herstellung (Herstellungswert 600 €) für private Zwecke.',
  'F165-2': 'W. Kurz bezahlt den Kleinwagen seiner Tochter (14.000 €) per Überweisung vom Geschäftskonto.',
  'F166-3a': 'Wir kaufen ein Geschäftsfahrzeug auf Ziel: 50.000 € netto + 19 % Umsatzsteuer. Herr Kurz nutzt es auch privat. Buchen Sie die Anschaffung.',
  'F166-3b': 'Herr Kurz nutzt das Geschäftsfahrzeug auch privat: Gesamtkosten 12.000 €, privater Anteil laut Fahrtenbuch 25 %. Buchen Sie die private Nutzung.',
  'F166-4': 'Auf dem Geschäftsbankkonto geht für Herrn Kurz eine Erstattung von Einkommen- und Kirchensteuer über 12.800 € ein.',
  // Personal
  'F186-1': 'Buchen Sie den Bankeinzug der Sozialversicherungsbeiträge.',
  'F186-2': 'Buchen Sie die Gehaltszahlung.',
  'F186-3': 'Buchen Sie den Arbeitgeberanteil zur Sozialversicherung.',
  'F186-4': 'Buchen Sie die Überweisung der einbehaltenen Steuern an das Finanzamt.',
  'F189-1': 'Buchen Sie im Februar die Auszahlung des Vorschusses.',
  'F190-1': 'Buchen Sie den Bankeinzug der Sozialversicherungsbeiträge.',
  'F190-2': 'Buchen Sie die Gehaltszahlung im März.',
  'F190-3': 'Buchen Sie den Arbeitgeberanteil zur Sozialversicherung.',
  'F190-4': 'Buchen Sie die Überweisung der einbehaltenen Steuern an das Finanzamt.',
  'F193-1': 'Buchen Sie den Bankeinzug der Sozialversicherungsbeiträge (Arbeitnehmer- und Arbeitgeberanteil).',
  'F193-2': 'Buchen Sie die Lohnzahlung.',
  'F193-3': 'Buchen Sie den Arbeitgeberanteil zur Sozialversicherung.',
  'F193-4': 'Buchen Sie die Überweisung der einbehaltenen Steuern an das Finanzamt.',
  'F193-5': 'Zusätzlich zahlt das Unternehmen 1.500 € bar als Zuschuss für eine Betriebsfeier.',
  'F195-2': 'Buchen Sie die Gehaltszahlung.',
  'F196-1': 'Wir zahlen einem Mitarbeiter einen Lohnvorschuss von 4.000 € per Banküberweisung.',
  'F196-2': 'Die Krankenkasse zieht Sozialversicherungsbeiträge über 3.110 € vom Bankkonto ein.',
  'F196-3':
    'Lohnabrechnung, dabei werden 250 € vom Vorschuss eines Mitarbeiters einbehalten:\nBruttolöhne 7.800 €\nLohn- und Kirchensteuer 860 €\nSozialversicherung, Arbeitnehmeranteil 1.560 €\nverrechneter Vorschuss 250 €\nAuszahlung per Bank 5.130 €',
  'F196-4': 'Buchen Sie den Arbeitgeberanteil zur Sozialversicherung über 1.550 €.',
  'F196-5': 'Die einbehaltenen Steuern über 860 € werden im Folgemonat an das Finanzamt überwiesen.',
  // Abgrenzung
  'F204-1': 'Buchen Sie zum 31. Dezember des alten Jahres.',
  'F204-5': 'Buchen Sie im neuen Jahr die Zahlung.',
  'F205-1': 'Buchen Sie zum 31. Dezember des alten Jahres.',
  'F205-5': 'Buchen Sie im neuen Jahr den Zahlungseingang.',
  'F207-1': 'Buchen Sie die Mietvorauszahlung am 1. Dezember.',
  'F207-2': 'Buchen Sie die Abgrenzung zum 31. Dezember des Abschlussjahres.',
  'F208-2': 'Lösen Sie im Folgejahr die aktive Rechnungsabgrenzung auf.',
  'F209-1': 'Buchen Sie die Mieteinnahme am 1. Dezember.',
  'F209-2': 'Buchen Sie die Abgrenzung zum 31. Dezember des Abschlussjahres.',
  'F210-2': 'Lösen Sie im Folgejahr die passive Rechnungsabgrenzung auf.',
  'F212-1': 'Bilden Sie zum 31. Dezember die Rückstellung.',
  'F213-1': 'Im Juni des Folgejahres überweisen wir die Gewerbesteuer. Zahlungsbetrag: 5.000 €.',
  'F214-1': 'Im Juni des Folgejahres überweisen wir die Gewerbesteuer. Zahlungsbetrag: 4.000 €.',
  'F215-1': 'Im Juni des Folgejahres überweisen wir die Gewerbesteuer. Zahlungsbetrag: 5.200 €.',
  ...abc('A10-1', 'Am 1. Juli überweisen wir die Kfz-Steuer für die Firmenwagen für ein Jahr im Voraus: 600 €.'),
  ...abc('A10-2', 'Für eine EDV-Anlage haben wir einen Wartungsvertrag. Am 2. Mai überweisen wir den Jahresbetrag für Mai bis April: 1.428 € brutto.'),
  ...abc('A10-3', 'Am 1. Oktober erhalten wir die Jahreszinsen für ein Darlehen, das wir vergeben haben, im Voraus auf unser Bankkonto: 1.200 €.'),
  ...abc('A10-4', 'Die Bank schreibt uns die Zinsen für 1. Oktober bis 31. Dezember erst im Januar gut: 525 €.'),
  ...abc('A10-5', 'Am 23. Dezember überweist uns ein Mieter bereits die Januarmiete für seine Lagerräume: 2.500 €.'),
  ...abc('A10-6', 'Am 1. November bezahlen wir die Gebäudeversicherung für ein Jahr im Voraus: 3.600 €.'),
  ...abc('A10-7', 'Die Provision unseres Handelsvertreters für Dezember überweisen wir erst im Januar. Die Abrechnung liegt schon vor: 4.000 € netto + Umsatzsteuer.'),
  ...abc('A10-8', 'Die Zinsen für ein aufgenommenes Darlehen für November bis Januar (900 €) zahlen wir wie vereinbart erst Ende Januar.'),
  ...abc('A10-9', 'Die Zinsen für ein Darlehen, das wir vergeben haben, für 1. Oktober bis 31. Dezember (600 €) haben wir am Jahresende noch nicht erhalten.'),
  'A11-0': 'Altes Geschäftsjahr: Bilden Sie zum Bilanzstichtag (31.12.) die Rückstellung.',
  'A11-a': 'Neues Geschäftsjahr: Am 20. April kommt der Gebührenbescheid des Gerichts über 12.000 €. Wir überweisen den Betrag.',
  'A11-b': 'Neues Geschäftsjahr: Am 20. April kommt der Gebührenbescheid des Gerichts über 15.000 €. Wir überweisen den Betrag.',
  'A11-c': 'Neues Geschäftsjahr: Am 20. April kommt der Gebührenbescheid des Gerichts über 10.000 €. Wir überweisen den Betrag.',
  // Aufgabe 6 – Belege
  'A6-1': 'Wir kaufen Rohstoffe auf Ziel: 9.600 € netto + 1.824 € Umsatzsteuer = 11.424 €.',
  'A6-2': 'Laut Materialentnahmescheinen werden Rohstoffe für 32.000 € und Betriebsstoffe für 2.500 € verbraucht.',
  'A6-3': 'Wir kaufen Büromaterial bar: 280 € netto + 53,20 € Umsatzsteuer = 333,20 €.',
  'A6-4': 'Wir überweisen Löhne über 8.500 €.',
  'A6-5': 'Wir überweisen die Rechnung für unsere Werbeanzeigen: 800 € netto + 152 € Umsatzsteuer = 952 €.',
  'A6-6': 'Wir verkaufen eigene Erzeugnisse auf Ziel: 25.000 € netto + 4.750 € Umsatzsteuer = 29.750 €.',
  'A6-7': 'Wir bezahlen eine Maschinenreparatur bar: 700 € netto + 133 € Umsatzsteuer = 833 €.',
  'A6-8': 'Laut Materialentnahmeschein werden Hilfsstoffe im Wert von 6.200 € verbraucht.',
  'A6-9': 'Wir kaufen Betriebsstoffe auf Ziel: 4.500 € netto + 855 € Umsatzsteuer = 5.355 €.',
  'A6-10': 'Kunden überweisen uns Rechnungsbeträge von insgesamt 18.564 €.',
  'A6-11': 'Wir verkaufen eigene Erzeugnisse auf Ziel: 42.000 € netto + 7.980 € Umsatzsteuer = 49.980 €.',
  'A6-12': 'Wir kaufen Briefmarken für 550 € bar.',
  'A6-13': 'Abschluss: Buchen Sie die Abschreibungen auf Technische Anlagen und Maschinen (5.000 €) und auf Andere Anlagen/BGA (1.400 €).',
  'A6-14': 'Abschluss: Der Schlussbestand an unfertigen Erzeugnissen beträgt laut Inventur 18.000 € (Anfangsbestand 22.000 €). Buchen Sie die Bestandsveränderung.',
  'A6-15': 'Abschluss: Der Schlussbestand an fertigen Erzeugnissen beträgt laut Inventur 26.000 € (Anfangsbestand 15.000 €). Buchen Sie die Bestandsveränderung.',
  'A6-16': 'Abschluss: Verrechnen Sie die Vorsteuer (Saldo 3.017,20 €) mit der Umsatzsteuer (Saldo 12.730 €).',
  // Aufgabe 8 – Willi Weissnix (bestandsorientiert)
  'A8-1': 'Wir kaufen Handelswaren für 25.700 € netto auf Ziel.',
  'A8-2': 'Für eingekaufte Handelswaren stellt uns der Spediteur Eingangsfracht über 476 € brutto in Rechnung, die wir bar bezahlen. Die Rechnung ist noch nicht gebucht.',
  'A8-3': 'Wir verkaufen Handelswaren für 15.400 € netto auf Ziel.',
  'A8-4': 'Wir überweisen Fertigungslöhne über 5.250 €.',
  'A8-5': 'Ein Servicetechniker repariert eine Maschine in unserem Unternehmen. Die Reparatur über 714 € brutto bezahlen wir bar. Die Rechnung ist noch nicht gebucht.',
  'A8-6': 'In der Fertigung werden Rohstoffe für 12.500 € und Hilfsstoffe für 4.000 € verbraucht.',
  'A8-7': 'Wir verkaufen eigene Erzeugnisse für 64.700 € netto auf Ziel.',
  'A8-8': 'Der Spediteur bringt verkaufte Erzeugnisse zum Kunden und verlangt dafür 833 € brutto, die wir bar bezahlen. Die Rechnung ist noch nicht gebucht.',
  'A8-9': 'Wir schicken beschädigte Rohstoffe an den Lieferanten zurück und erhalten eine Gutschrift über 595 € brutto. Die Lieferung haben wir auf Ziel gekauft, schon gebucht und noch nicht bezahlt.',
  'A8-10': 'Unser Rohstofflieferant gewährt uns einen Bonus über 1.190 € brutto. Er wird mit unserer offenen Rechnung verrechnet.',
  'A8-11': 'Ein Kunde schickt uns beschädigte Erzeugnisse im Nettowert von 2.000 € zurück. Wir erteilen ihm eine Gutschrift.',
  'A8-12': 'Ein Kunde, dem wir Handelswaren auf Ziel verkauft haben, beanstandet die Ware. Wir gewähren ihm einen Preisnachlass von 1.428 € brutto.',
  'A8-13': 'Wir überweisen die Miete für unsere Geschäftsräume über 2.800 €.',
  'A8-14a': 'Der Inhaber Willi Weißnix entnimmt der Kasse 650 € für private Zwecke.',
  'A8-14b': 'Außerdem entnimmt Willi Weißnix Handelswaren im Nettowert von 1.500 € für private Zwecke.',
  'A8-15': 'Abschluss: Buchen Sie die Abschreibungen auf Technische Anlagen und Maschinen (9.600 €) und auf Andere Anlagen/Betriebs- und Geschäftsausstattung (2.300 €).',
  'A8-16': 'Abschluss: Schließen Sie das Unterkonto 2002 Nachlässe für Rohstoffe ab (Saldo 1.000 €).',
  'A8-17': 'Abschluss: Schließen Sie das Unterkonto 2281 Bezugskosten für Handelswaren ab (Saldo 400 €).',
  'A8-18': 'Abschluss: Der Schlussbestand an Handelswaren beträgt 20.000 € (Anfangsbestand 6.000 €, Einkauf 25.700 €, Bezugskosten 400 €). Buchen Sie den Wareneinsatz.',
  'A8-19': 'Abschluss: Der Schlussbestand an unfertigen Erzeugnissen beträgt laut Inventur 16.000 € (Anfangsbestand 18.000 €). Buchen Sie die Bestandsveränderung.',
  'A8-20': 'Abschluss: Der Schlussbestand an fertigen Erzeugnissen beträgt 29.000 € (Anfangsbestand 21.500 €). Buchen Sie die Bestandsveränderung.',
  'A8-21': 'Abschluss: Schließen Sie das Konto 5101 Erlösberichtigungen für Handelswaren ab (Saldo 1.200 €).',
  'A8-22': 'Abschluss: Schließen Sie das Privatkonto ab (Entnahmen insgesamt 2.435 €).',
  'A8-23': 'Abschluss: Verrechnen Sie die Vorsteuer (Saldo 4.921 €) mit der Umsatzsteuer.',
  // Aufgabe 9 – aufwandsorientiert
  'A9-1': 'Wir kaufen Rohstoffe für 30.000 € netto und Hilfsstoffe für 10.000 € netto auf Ziel.',
  'A9-2': 'Für eingekaufte Rohstoffe und Hilfsstoffe werden uns Bezugskosten in Rechnung gestellt, die wir bar bezahlen: 1.200 € netto für die Rohstoffe, 800 € netto für die Hilfsstoffe. Die Rechnung ist noch nicht gebucht.',
  'A9-3': 'Kunden bezahlen bereits gebuchte Rechnungen über 5.950 € und ziehen 2 % Skonto ab.',
  'A9-4': 'Ein Teil der auf Ziel gekauften Rohstoffe ist beschädigt. Wir schicken Rohstoffe im Wert von 952 € brutto zurück und erhalten vom Lieferanten eine Gutschrift.',
  'A9-5': 'Wir bezahlen die bereits gebuchte Rechnung eines Rohstofflieferanten über 11.900 € brutto per Banküberweisung und ziehen 2 % Skonto ab.',
  'A9-6': 'Wegen einer Mängelrüge erhalten wir vom Hilfsstofflieferanten eine Gutschrift über 1.785 € brutto.',
  'A9-7': 'Der Inhaber entnimmt eigene Erzeugnisse im Nettowert von 700 € für private Zwecke.',
  'A9-8': 'Die Bank schreibt uns 600 € Zinsen gut.',
  'A9-9': 'Wir überweisen Löhne über 6.300 € an unsere Mitarbeiter.',
  'A9-10': 'Wir verkaufen eigene Erzeugnisse für 77.350 € brutto auf Ziel.',
  'A9-11': 'Unser Rohstofflieferant gewährt uns einen Bonus über 1.190 € brutto. Er wird mit unserer offenen Rechnung verrechnet.',
  'A9-12': 'Wir überweisen die Miete für unsere Geschäftsräume über 8.000 €.',
  'A9-13': 'Die Bank bucht eine Darlehenstilgung über 4.000 € von unserem Konto ab.',
  'A9-14': 'Abschluss: Buchen Sie die Abschreibungen auf Technische Anlagen und Maschinen (10.000 €) und auf Andere Anlagen/Betriebs- und Geschäftsausstattung (5.000 €).',
  'A9-15': 'Abschluss: Schließen Sie das Unterkonto 6001 Bezugskosten für Rohstoffe ab (Saldo 1.200 €).',
  'A9-16': 'Abschluss: Schließen Sie das Unterkonto 6002 Nachlässe für Rohstoffe ab (Saldo 1.200 €).',
  'A9-17': 'Abschluss: Schließen Sie das Unterkonto 6021 Bezugskosten für Hilfsstoffe ab (Saldo 800 €).',
  'A9-18': 'Abschluss: Schließen Sie das Unterkonto 6022 Nachlässe für Hilfsstoffe ab (Saldo 1.500 €).',
  'A9-19': 'Abschluss: Der Schlussbestand an Rohstoffen beträgt 60.000 € (Anfangsbestand 50.000 €). Buchen Sie die Bestandsveränderung.',
  'A9-20': 'Abschluss: Der Schlussbestand an Hilfsstoffen beträgt 8.000 € (Anfangsbestand 20.000 €). Buchen Sie die Bestandsveränderung.',
  'A9-21': 'Abschluss: Der Schlussbestand an unfertigen Erzeugnissen beträgt laut Inventur 15.000 € (Anfangsbestand 10.000 €). Buchen Sie die Bestandsveränderung.',
  'A9-22': 'Abschluss: Der Schlussbestand an fertigen Erzeugnissen beträgt 22.000 € (Anfangsbestand 30.000 €). Buchen Sie die Bestandsveränderung.',
  'A9-23': 'Abschluss: Schließen Sie das Konto 5001 Erlösberichtigungen ab (Saldo 100 €).',
  'A9-24': 'Abschluss: Schließen Sie das Privatkonto ab (Saldo 833 €).',
  'A9-25': 'Abschluss: Verrechnen Sie die Vorsteuer (Saldo 7.315 €) mit der Umsatzsteuer.',
  // Altklausuren 2020: Abgrenzung
  'KL20M-1a': 'Buchen Sie die zeitliche Abgrenzung zum Abschlussstichtag 31.12.01.',
  'KL20M-1b': 'Schließen Sie das Konto Mietaufwand über das GuV-Konto ab.',
  'KL20M-1c': 'Schließen Sie die sonstige Verbindlichkeit über das Schlussbilanzkonto ab.',
  'KL20M-1d': 'Jahr 02: Eröffnen Sie das Konto sonstige Verbindlichkeiten.',
  'KL20M-1e': 'Jahr 02: Am 31.01.02 zahlen wir die Miete per Banküberweisung.',
  'KL20M-2a': 'Buchen Sie die zeitliche Abgrenzung zum Abschlussstichtag 31.12.01.',
  'KL20M-2b': 'Schließen Sie das Konto Lizenzaufwand über das GuV-Konto ab.',
  'KL20M-2c': 'Schließen Sie die aktive Rechnungsabgrenzung über das Schlussbilanzkonto ab.',
  'KL20M-2d': 'Jahr 02: Eröffnen Sie das Konto aktive Rechnungsabgrenzung.',
  'KL20M-2e': 'Jahr 02: Lösen Sie die aktive Rechnungsabgrenzung auf.',
  'KL20S-1a': 'Buchen Sie die zeitliche Abgrenzung zum Abschlussstichtag 31.12.01.',
  'KL20S-1b': 'Schließen Sie das Konto Mieterträge über das GuV-Konto ab.',
  'KL20S-1c': 'Schließen Sie die sonstige Forderung über das Schlussbilanzkonto ab.',
  'KL20S-1d': 'Jahr 02: Eröffnen Sie das Konto sonstige Forderungen.',
  'KL20S-1e': 'Jahr 02: Am 31.01.02 überweist uns der Mieter die Miete.',
  'KL20S-2a': 'Buchen Sie die zeitliche Abgrenzung zum Abschlussstichtag 31.12.01.',
  'KL20S-2b': 'Schließen Sie das Konto Lizenzaufwand über das GuV-Konto ab.',
  'KL20S-2c': 'Schließen Sie die aktive Rechnungsabgrenzung über das Schlussbilanzkonto ab.',
  'KL20S-2d': 'Jahr 02: Eröffnen Sie das Konto aktive Rechnungsabgrenzung.',
  'KL20S-2e': 'Jahr 02: Lösen Sie die aktive Rechnungsabgrenzung auf.',
};

/** Unterfragen (Feld "ask") nach Aufgaben-ID. */
export const ASK: Record<string, string> = Object.fromEntries(
  ['1', '2', '3', '4', '5', '6', '7', '8', '9'].flatMap((n) => [
    [`A10-${n}a`, 'Teil a: Buchung im laufenden Jahr'],
    [`A10-${n}b`, 'Teil b: Zeitliche Abgrenzung zum 31. Dezember'],
    [`A10-${n}c`, 'Teil c: Buchung im neuen Jahr'],
  ]),
);

/** Ausgangslagen – Schluessel ist eine beliebige Aufgabe der Gruppe; gilt fuer alle mit gleicher Ausgangslage. */
export const CTX: Record<string, string> = {
  'F106-2':
    'Zum Schluss des vierten Geschäftsjahres beträgt der Schlussbestand an fertigen Erzeugnissen laut Inventur 2.000 €, der an unfertigen Erzeugnissen 48.000 € (jeweils zu Herstellungskosten). Anfangsbestände: fertige Erzeugnisse 10.000 €, unfertige Erzeugnisse 0 €.',
  'F109-1':
    'Anfangsbestände: unfertige Erzeugnisse 12.000 €, fertige Erzeugnisse 18.000 €. Schlussbestände: unfertige Erzeugnisse 16.000 €, fertige Erzeugnisse 26.000 €. Im GuV-Konto stehen Aufwendungen von 85.000 € und Umsatzerlöse von 120.000 €.',
  'F112-1':
    'Anfangsbestände: unfertige Erzeugnisse 10.200 €, fertige Erzeugnisse 22.400 €. Schlussbestände laut Inventur: unfertige Erzeugnisse 8.000 €, fertige Erzeugnisse 10.200 €. Erträge 96.920 €, Aufwendungen 62.840 €.',
  'F123-1':
    'Der Dosenhersteller Toni Tin e. Kfm. bucht Werkstoffeinkäufe bestandsorientiert. Er kauft 10 t Stahlblech auf Ziel, Rechnungsbetrag 8.925 € brutto (inklusive 19 % Umsatzsteuer). Im Laufe des Jahres wird zweimal Stahlblech aus dem Lager entnommen: für 2.000 € und für 4.000 €. Die Inventur am Jahresende ergibt einen Bestand von 500 €.',
  'F131-1':
    'Wir kaufen Rohstoffe für 1.000 € netto + Umsatzsteuer auf Ziel. Nach der Lieferung stellen wir fest, dass ein Teil beschädigt ist. Rohstoffe im Nettowert von 250 € gehen zurück, der Lieferant schickt uns eine Gutschrift.',
  'F134-1':
    'Wir haben Rohstoffe für 3.000 € netto + Umsatzsteuer auf Ziel gekauft (bestandsorientiert). Wegen unserer Mängelrüge gewährt uns der Lieferant 20 % Preisnachlass.',
  'F153-1':
    'Wir haben einem Kunden eigene Erzeugnisse für 5.000 € netto + 950 € Umsatzsteuer auf Ziel verkauft. Er schickt beschädigte Erzeugnisse im Nettowert von 600 € zurück, wir schreiben ihm 600 € + 19 % Umsatzsteuer gut.',
  'F156-1':
    'Wir haben einem Kunden eigene Erzeugnisse für 10.000 € netto + Umsatzsteuer auf Ziel verkauft. Wegen seiner Mängelrüge gewähren wir ihm nachträglich 20 % Preisnachlass.',
  'F159-1': 'Bilden Sie die Buchungssätze.',
  'F167-1': 'Entnahmen insgesamt 18.284 €, Einlagen 12.800 €. Das Konto 5420 Entnahme von Gegenständen und sonstigen Leistungen hat einen Saldo von 3.600 €.',
  'F175-1': 'Ein Fahrzeug mit Anschaffungskosten von 160.000 € wird über 8 Jahre linear abgeschrieben.',
  'F176-1':
    'Ein Fahrzeug mit Anschaffungskosten von 160.000 € wird über 8 Jahre linear abgeschrieben – aber nicht direkt auf dem Anlagekonto, sondern „indirekt“ auf dem Passivkonto „Wertberichtigungen zu Sachanlagen“.',
  'F186-1':
    'Bruttogehalt 4.485 €, Lohn- und Kirchensteuer 313,74 €, Sozialversicherung: Arbeitnehmeranteil 948,58 €, Arbeitgeberanteil 948,58 €. Die Krankenkasse zieht insgesamt 1.897,16 € vom Bankkonto ein.',
  'F189-1':
    'Herbert Till erhält im Februar einen Vorschuss von 1.500 € per Banküberweisung. Davon werden bei den folgenden Gehaltszahlungen jeden Monat 300 € einbehalten. Im März: Bruttogehalt 3.985 €, Lohn- und Kirchensteuer 207,79 €, Sozialversicherung je 842,83 € für Arbeitnehmer und Arbeitgeber.',
  'F193-1':
    'Arbeiter Krause erhält im Juli zu seinem Lohn von 2.060 € eine Erholungsbeihilfe von 200 €. Abzüge: Lohn- und Kirchensteuer 151,41 €, Sozialversicherung 491,55 €. Der Arbeitgeberanteil zur Sozialversicherung beträgt 477,99 €.',
  'F195-2':
    'Herr Koll ist Angestellter der Coolmax GmbH. Er kauft bei seinem Arbeitgeber eine Kühl-Gefrierkombination zum Vorzugspreis von 250 € netto zuzüglich Umsatzsteuer; der Betrag wird mit seinem Gehalt verrechnet. Bruttogehalt 3.985 €, Lohn- und Kirchensteuer 207,79 €, Arbeitnehmeranteil zur Sozialversicherung 842,83 €.',
  'F196-1': 'Bilden Sie die Buchungssätze.',
  'F204-1': 'Die Lagermiete für Dezember (1.000 €) überweisen wir erst im Januar des nächsten Jahres.',
  'F205-1': 'Unser Mieter überweist die Lagermiete für Dezember (1.000 €) erst im Januar.',
  'F209-1': 'Am 1. Dezember erhalten wir von unserem Mieter die Miete für Dezember bis Februar: insgesamt 3.000 €.',
  'A10-1a': 'Jeder Geschäftsfall hat drei Teile: (a) Buchung im laufenden Jahr, (b) zeitliche Abgrenzung zum 31. Dezember, (c) Buchung im neuen Jahr.',
  'A11-0': 'Für einen laufenden Prozess rechnen wir zum Bilanzstichtag mit Gerichtskosten von 12.000 €. Bezahlt wird später per Banküberweisung.',
  'A6-1': 'Bilden Sie die Buchungssätze. Werkstoffeinkäufe werden bestandsorientiert gebucht, der Verbrauch laufend laut Materialentnahmeschein.',
  'A8-1': 'Bilden Sie die Buchungssätze. Einkäufe von Werkstoffen und Waren werden bestandsorientiert gebucht, die bekannten Unterkonten sind zu nutzen.',
  'A9-1': 'Bilden Sie die Buchungssätze. Einkäufe von Werkstoffen und Waren werden aufwandsorientiert gebucht, die bekannten Unterkonten sind zu nutzen.',
  'KL20S-1a':
    'Mit unserem Mieter haben wir 6.000 € Miete pro Monat vereinbart. Er zahlt alle drei Monate nachträglich. Die nächste Zahlung ist am 31.01.02 fällig; an diesem Tag überweist er sie uns.',
};

/**
 * Gruppen mit nur allgemeiner Anweisung als Ausgangslage – die Aufgaben sind
 * unabhaengig und duerfen einzeln gemischt werden (Teile a/b/c bleiben zusammen).
 */
export const LOOSE = ['F58-1', 'F66-1', 'F98-1', 'F145-1A', 'F145-1B', 'F159-1', 'F165-1', 'F196-1', 'A10-1a', 'A6-1', 'A8-1', 'A9-1'];

/** Buchungssaetze aus den Probeklausuren (Zufallsklausur) – Schluessel "f1#0". */
export const PKD_Q: Record<string, string> = {
  'f1#0': 'Wir kaufen Rohstoffe für 8.000 € netto auf Ziel.',
  'f1#1': 'Für eingekaufte Rohstoffe stellt uns der Spediteur eine Eingangsfracht über 357 € brutto in Rechnung, die wir sofort bar bezahlen. Die Rechnung ist noch nicht gebucht.',
  'f1#2': 'Wir bezahlen eine bereits gebuchte Rohstoffrechnung über 9.520 € brutto (8.000 € netto) per Banküberweisung und ziehen 2 % Skonto ab.',
  'f1#3': 'Wir verkaufen eigene Erzeugnisse auf Ziel. Der Rechnungsbetrag ist 23.800 €.',
  'f1#4': 'Ein Kunde, dem wir eigene Erzeugnisse auf Ziel verkauft haben, beanstandet die Ware. Wir gewähren ihm einen Preisnachlass von 1.190 € brutto.',
  'f1#5': 'Der Inhaber entnimmt eigene Erzeugnisse im Nettowert von 600 € für private Zwecke.',
  'f1#6': 'Wir kaufen einen Lieferwagen und überweisen den Rechnungsbetrag von 35.700 €.',
  'f1#7': 'Laut Materialentnahmeschein werden in der Fertigung Rohstoffe im Wert von 5.500 € verbraucht.',
  'f2#0': 'Wir kaufen Hilfsstoffe für 4.000 € netto und Handelswaren für 6.000 € netto auf Ziel.',
  'f2#1': 'Ein Teil der eingekauften Handelswaren ist beschädigt und geht an den Lieferanten zurück. Er schreibt uns 1.190 € brutto gut.',
  'f2#4': 'Unser Hilfsstofflieferant gewährt uns einen Bonus über 595 € brutto. Er wird mit unserer offenen Rechnung verrechnet.',
};

/** Abschluss-Schritte der T-Konten-Aufgaben (gleicher Text in mehreren Aufgaben). */
const STEP_TEXT: Record<string, string> = {
  'Abschlussangabe: Abschreibungen buchen': 'Buchen Sie die Abschreibungen laut Abschlussangaben.',
  'Abschlussangabe: Bestandsveränderung bei den Rohstoffen buchen': 'Buchen Sie die Bestandsveränderung bei den Rohstoffen laut Abschlussangaben.',
  'Abschlussangabe: Bestandsveränderung bei den fertigen Erzeugnissen': 'Buchen Sie die Bestandsveränderung bei den fertigen Erzeugnissen laut Abschlussangaben.',
  'Abschlussangabe: Bestandsveränderung bei den unfertigen Erzeugnissen': 'Buchen Sie die Bestandsveränderung bei den unfertigen Erzeugnissen laut Abschlussangaben.',
  'Abschlussangabe: Gewerbesteuer des laufenden Jahres': 'Buchen Sie die erwartete Gewerbesteuer des laufenden Jahres laut Abschlussangaben.',
  'Abschlussangabe: Rohstoffe – Inventurbestand mit Buchbestand abgleichen': 'Vergleichen Sie bei den Rohstoffen den Bestand laut Inventur mit dem Buchbestand und buchen Sie die Differenz.',
  'Abschlussangabe: Wareneinsatz der Handelswaren buchen': 'Buchen Sie den Wareneinsatz der Handelswaren laut Abschlussangaben.',
  'Vorsteuer und Umsatzsteuer verrechnen': 'Verrechnen Sie Vorsteuer und Umsatzsteuer.',
  'Umsatzsteuer (Sollsaldo aus dem Skonto) mit der Vorsteuer verrechnen': 'Verrechnen Sie die Umsatzsteuer (Sollsaldo durch den Skonto) mit der Vorsteuer.',
  'Privatkonto über das Eigenkapital abschließen': 'Schließen Sie das Privatkonto über das Eigenkapitalkonto ab.',
  'Aufwandskonten über das GuV-Konto abschließen': 'Schließen Sie alle Aufwandskonten über das GuV-Konto ab.',
  'Ertragskonten über das GuV-Konto abschließen': 'Schließen Sie alle Ertragskonten über das GuV-Konto ab.',
  'GuV-Konto abschließen: Gewinn aufs Eigenkapital': 'Schließen Sie das GuV-Konto ab: Der Gewinn geht auf das Eigenkapitalkonto.',
  'Abschreibung Technische Anlagen und Maschinen': 'Buchen Sie die Abschreibung auf Technische Anlagen und Maschinen.',
  'Abschreibung Fuhrpark': 'Buchen Sie die Abschreibung auf den Fuhrpark.',
  'Abschreibung Andere Anlagen/BGA': 'Buchen Sie die Abschreibung auf Andere Anlagen/BGA.',
  'Rohstoffe: Buchbestand 32.640 > Inventur 32.000 – Inventurdifferenz als Verbrauch':
    'Rohstoffe: Gebucht sind 32.640 €, laut Inventur sind nur 32.000 € vorhanden. Buchen Sie die Differenz als Verbrauch.',
  'Kfz-Steuer zeitlich abgrenzen (Fall 6: 9 Monate gehören ins Folgejahr)': 'Grenzen Sie die Kfz-Steuer aus Fall 6 zeitlich ab: 9 Monate gehören ins Folgejahr.',
};

/** "(6a) Text…\nTeil a: Gehalts-/Lohnzahlung" -> Hinweis, was in diesem Schritt gebucht wird. */
const PART: Record<string, string> = {
  'Gehalts-/Lohnzahlung': 'die Lohn- bzw. Gehaltszahlung',
  'Arbeitgeberanteil zur SV': 'den Arbeitgeberanteil zur Sozialversicherung',
  Barentnahme: 'die Barentnahme',
  'Entnahme der Fertigwaren': 'die Entnahme der Fertigwaren',
  Handelsvertreter: 'die Rechnung des Handelsvertreters',
  Spediteur: 'die Rechnung des Spediteurs',
  Gehaltszahlung: 'die Gehaltszahlung',
};

/** Kurze Notizen aus den Rohdaten ("SB 26.000 < AB 30.000") in Worte fassen. */
export function humanNote(s: string): string {
  return s
    .replace(/SB ([\d.]+) < AB ([\d.]+)/g, 'Schlussbestand $1 € ist kleiner als Anfangsbestand $2 €')
    .replace(/SB ([\d.]+) > AB ([\d.]+)/g, 'Schlussbestand $1 € ist größer als Anfangsbestand $2 €')
    .replace(/Buchbestand ([\d.]+) > Inventur ([\d.]+)/g, 'Buchbestand $1 € ist größer als der Inventurbestand $2 €')
    .replace(/\bErz\./g, 'Erzeugnisse')
    .replace(/\blfd\./g, 'laufendes')
    .replace(/\bVSt\b/g, 'Vorsteuer')
    .replace(/\bUSt\b/g, 'Umsatzsteuer')
    .replace(/ \/ /g, ' : ');
}

/** Text eines T-Konten-Schritts lesbar machen. */
export function stepText(q: string): string {
  if (STEP_TEXT[q]) return STEP_TEXT[q];
  let m = /^Unterkonto (.+) abschließen$/.exec(q);
  if (m) return `Schließen Sie das Unterkonto ${m[1]} ab.`;
  m = /^(.+): SB ([\d.]+) ([<>]) AB ([\d.]+) – Bestands(mehrung|minderung)$/.exec(q);
  if (m)
    return `${m[1]}: Der Schlussbestand (${m[2]} €) ist ${m[3] === '>' ? 'höher' : 'niedriger'} als der Anfangsbestand (${m[4]} €). Buchen Sie die Bestands${m[5]}.`;
  m = /^Abschreibung der Maschine \(linear, (\d+) Jahre, ab (.+)\)$/.exec(q);
  if (m) return `Buchen Sie die Abschreibung der Maschine (linear, Nutzungsdauer ${m[1]} Jahre, in Betrieb seit ${m[2]}).`;
  m = /^(\(\d+[a-z]\)) ([\s\S]+)\nTeil [a-z]: (.+)$/.exec(q);
  if (m) {
    const part = m[3] === 'Gehalts-/Lohnzahlung' ? (/Lohnabrechnung|Löhne/.test(m[2]) ? 'die Lohnzahlung' : 'die Gehaltszahlung') : (PART[m[3]] ?? m[3]);
    return tidy(`${m[1]} Buchen Sie in diesem Schritt nur ${part}.\n${m[2]}`);
  }
  return tidy(q);
}

function both(base: string, text: string): Record<string, string> {
  return { [`${base}A`]: text, [`${base}B`]: text };
}

function abc(base: string, text: string): Record<string, string> {
  return { [`${base}a`]: text, [`${base}b`]: text, [`${base}c`]: text };
}
