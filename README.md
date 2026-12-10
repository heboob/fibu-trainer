# FiBu-Trainer

Finanzbuchhaltung lernen wie mit einer Sprach-App: kurze Lektionen auf einem Lernpfad, sofortige Rückmeldung, Serie, XP und eine Wiederholung, die Aufgaben kurz vor dem Vergessen zurückholt.

Läuft auf Handy, Tablet und PC und lässt sich als App installieren (PWA, auch offline). Der Fortschritt bleibt **nur auf dem Gerät** – kein Konto, keine Cloud. Zum Gerätewechsel gibt es QR-Codes oder eine Datei.

## Inhalt

14 Einheiten mit Inhalten aus Skript, Übungsblättern und Altklausuren (WWI2026H):

| Einheit | Was geübt wird |
|---|---|
| Rechnungswesen & Inventur | Buchführungspflicht, Inventur, Inventar, Eigenkapitalvergleich |
| Kontoarten | Aktiv, Passiv, Aufwand, Ertrag |
| Soll und Haben | Auf welche Seite gehört die Buchung? |
| Die vier Grundfälle | Aktivtausch, Passivtausch, Mehrung, Minderung |
| Buchungssätze Level 1–10 | Bestandskonten bis Jahresabschluss: Umsatzsteuer, Beschaffung, Absatz, Privat, Personal, Abschreibung, Abschluss, Abgrenzung, Rückstellungen |

Übungsarten: Auswahlfragen, Rechenaufgaben, offene Klausurfragen mit Musterlösung und Selbsteinschätzung, Buchungssätze (Konto direkt ins Feld tippen, Vorschläge erscheinen darunter; Beträge bekommen beim Tippen Tausenderpunkte). Bei Buchungssätzen gibt es nach dem ersten Fehlversuch Tipps Zeile für Zeile (z. B. „Vorsteuer und Umsatzsteuer verwechselt“, „Das ist der Bruttobetrag“), danach die Musterlösung.

**T-Konten und Abschluss:** Übungsaufgaben in den Themen (die Alt- und Probeklausur-Aufgaben liegen im Reiter Klausuren). Zuerst die Anfangsbestände selbst eintragen, danach jede Buchung selbst in die Konten (Feld „+“ unter Soll oder Haben). Bei manchen Schritten ist der Buchungssatz vorgegeben, bei anderen nicht – das wechselt bei jedem Durchgang. Zum Schluss die Schlussbestände (SBK). Die Konten lassen sich umschalten: **Tabelle** (wie in der Klausur) oder **T-Konten** wie auf den Folien. **Zuschauen:** Wer nicht weiterkommt, lässt sich den aktuellen Schritt vormachen – die Gedanken erscheinen nacheinander (lesen, überlegen, eintragen, Kontrolle), die Einträge wandern dabei live in die Konten; danach auf Wunsch gleich den nächsten Schritt.

**Klausuren (eigener Reiter):** Zufallsklausur im Aufbau der echten Klausur (A1 7 P., A2 8 P., A3 16 P., A4 29 P.), bei jedem Start neu gemischt, dazu die Probeklausuren 1 und 2 und die Altklausuren Mai 2020, Sept. 2020 und Juni 2021 im Original. 60 Minuten mit Zeitanzeige, keine Rückmeldung bis zur Abgabe. Danach Punkte je Aufgabe, Teilpunkte, Folgefehler in A4, Selbstbewertung offener Fragen und die Note nach der DHBW-Notenskala (Studienbereich Wirtschaft, Tabelle vom 05.07.2022: 50 % = 4,0, volle Punktzahl = 1,0). Ergebnisse werden gespeichert.

Rechnen, Abgrenzungs-Generator und Probeklausuren gibt es vorerst im klassischen Trainer (`klassisch.html`).

## Lernsystem

- **Lernpfad**: empfohlene Reihenfolge, jede Lektion ist trotzdem jederzeit startbar. Jede Einheit hat Tipps.
- **Themen**: Übersicht nach Klausuraufbau (Grundlagen, A1 Grundfälle, A2 Wissen, A3 Buchungssätze Level 1–10). Je Thema ein Balken richtig / falsch / offen, dazu alle Aufgaben als Liste. Frei üben: gemischt, nur Fehler, nur neue oder eine einzelne Aufgabe.
- **Reihenfolge**: Aufgaben in Lektionen, Übungen und Wiederholungen kommen bei jedem Start in neuer Reihenfolge; mehrteilige Aufgaben bleiben zusammen.
- **Keine Herzen**: Fehler kosten nichts. Falsche Aufgaben kommen am Ende der Lektion nochmal und landen in der Wiederholung.
- **Wiederholung** nach dem Karteikasten-Prinzip: richtig → Fach weiter (1, 3, 7, 16, 35, 90 Tage), falsch → sofort wieder dran.
- **XP und Serie**: 10 XP pro Lektion, 15 fehlerfrei. Tagesziel 10–50 XP.

## Entwicklung

```bash
npm install
npm run dev        # Entwicklungsserver
npm test           # Tests (Daten, Prüflogik, Wiederholung, QR-Übertragung)
npm run build      # fertige Seite in dist/
```

Handy-Vorschau im Entwicklungsserver: `/tools/phone.html`.

### Aufbau

```
src/
  data/trainer.json   Lerninhalte (aus dem klassischen Trainer extrahiert)
  domain/             Fachlogik: Konten, Buchungssatz-Prüfung, Grundfälle, Zufallsaufgaben
  engine/             Kursaufbau (Einheiten/Lektionen), Übungstypen
  store/              Fortschritt, Karteikasten, Zusammenführen, QR-Übertragung
  ui/                 Oberfläche (React)
tools/
  extract-trainer.mjs Inhalte aus public/klassisch.html neu extrahieren (npm run extract)
  make-icons.ps1      App-Icons erzeugen
```

Technik: React 19, TypeScript, Vite, vite-plugin-pwa. Schriften: Nohemi (Rajesh Rajput, Freeware, Lizenz in `public/fonts/nohemi`) und Inter (SIL OFL).

Bei jedem Push auf `main` baut GitHub Actions die Seite und veröffentlicht sie auf GitHub Pages.
