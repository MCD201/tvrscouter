# Konzept TVRScouter

## Entscheidungen

| Frage          | Entscheidung                                                       |
| -------------- | ------------------------------------------------------------------ |
| Einsatz        | Nachträglich per Video hat Vorrang, live funktioniert auch         |
| Detailtiefe    | Pro Spiel einstellbar: einfach, mittel, detailliert                |
| Gerät          | Laptop                                                             |
| Datenhaltung   | Nur lokal (IndexedDB), Sicherung und Weitergabe als JSON-Datei     |
| Videoquelle    | Lokale Dateien und YouTube                                         |
| Erfasste Teams | Pro Spiel wählbar: beide, nur Heim, nur Gast                       |
| Eingabe        | Tastatur und Maus                                                  |
| Auswertung     | Spielerstatistik, Videoclips, Rotationsanalyse, Richtungen/Heatmap |

## Detailstufen

| Stufe       | Aktionen                                   | Bewertung               | Zusätzlich                                        |
| ----------- | ------------------------------------------ | ----------------------- | ------------------------------------------------- |
| Einfach     | Aufschlag, Annahme, Angriff, Block, Abwehr | `#` `!` `=`             | –                                                 |
| Mittel      | wie einfach                                | `#` `+` `!` `-` `/` `=` | –                                                 |
| Detailliert | plus Zuspiel                               | wie mittel              | Start-/Zielzone (Aufschlag, Angriff), Angriffsart |

Spielstand, Aufschlag und Rotation laufen in allen Stufen mit.

## Fachliche Regeln

- Punkt für das eigene Team: `#` bei Aufschlag, Angriff und Block.
- Punkt für den Gegner: `=` bei jeder Aktion und `/` (geblockt) beim Angriff.
- Zwei Seiten derselben Ballberührung (Ass und Annahmefehler, geblockter Angriff
  und Blockpunkt, Angriffspunkt und Abwehrfehler) zählen nur einen Punkt.
- Wer den Aufschlag zurückgewinnt, rotiert. „Läufer n“ ist die Position des
  Zuspielers. Beim Doppelwechsel gilt der eingewechselte Zuspieler (Position
  „Zuspiel“ im Kader).
- Sätze gehen bis 25, der Entscheidungssatz bis 15, jeweils mit zwei Punkten
  Abstand.
- Liberos stehen nicht in der Aufstellung, sind aber immer als Spieler wählbar.
- Angriffseffizienz = (Punkte − Fehler − geblockt) / Versuche.
- Annahme positiv = `#` und `+`, perfekt = `#`.

## Technik

- `src/domain`: Fachlogik ohne Vue. Ein Spiel speichert nur die Liste der Events;
  Spielstand, Rotation und Statistik werden daraus berechnet. Korrekturen wirken
  dadurch automatisch auf alles Folgende.
- `src/db`, `src/stores`: Speicherung in IndexedDB über Dexie.
- `src/components`, `src/pages`: Oberfläche.
- Kader werden beim Anlegen in das Spiel kopiert. Spätere Änderungen lassen sich
  über „Spiel bearbeiten“ übernehmen.
- Videos werden nicht kopiert. Chrome und Edge merken sich den Verweis auf die
  Datei, andere Browser fragen nach jedem Neuladen erneut.

- Die PWA startet nach dem ersten Besuch offline (YouTube braucht Internet). Neue
  Versionen werden erst nach Bestätigung übernommen, nie mitten im Scouten.
- Die Daten gehören zur Internetadresse und zum Browser. Bei einem Wechsel der
  Adresse vorher eine Sicherung exportieren und danach importieren.

## Datensicherung

- Automatisch (Chrome und Edge am Computer): Nach Wahl eines Ordners schreibt die
  App etwa zehn Sekunden nach einer Änderung und bei jedem Start dorthin.
- Pro Gerät und Tag entsteht eine Datei, die letzten 30 bleiben. Vor dem Löschen
  eines Spiels und vor einem Import wird zusätzlich ein eigener Stand abgelegt.
- Andere Dateien im Ordner werden nie verändert, auch nicht die Sicherungen
  anderer Geräte.
- Ohne automatische Sicherung erinnert die App nach sieben Tagen.
- Videos sind nicht enthalten, nur Teams, Spiele und Aktionen.

## Live erfassen und Video später verknüpfen

1. Ohne Video scouten; jede Aktion erhält die Uhrzeit.
2. Später das Video laden und zu einer bekannten Aktion spulen.
3. In der Aktionsliste das Kettensymbol klicken. Diese und die folgenden
   Live-Aktionen erhalten ihre Videozeit. Bei Schnitten im Video, etwa in der
   Satzpause, an der ersten Aktion danach wiederholen.

## Noch offen

- Auswertung über mehrere Spiele hinweg.
- Aktionen nachträglich in die Mitte einfügen (bisher: ändern und löschen).
- Mehrere Videodateien pro Spiel.
- Export der Statistik als PDF oder CSV.
- Einwilligung der Spielerinnen und Spieler bei Weitergabe von Namen und Videos.
