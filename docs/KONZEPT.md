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
| Eingabe        | Tastatur, Maus und Sprache                                         |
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
  und Blockpunkt, Angriffspunkt und Abwehrfehler) zählen nur einen Punkt,
  egal in welcher Reihenfolge sie erfasst werden.
- Wer den Aufschlag zurückgewinnt, rotiert. „Läufer n“ ist die Position des
  Zuspielers. Beim Doppelwechsel gilt der eingewechselte Zuspieler (Position
  „Zuspiel“ im Kader).
- Sätze gehen bis 25, der Entscheidungssatz bis 15, jeweils mit zwei Punkten
  Abstand.
- Liberos stehen nicht in der Aufstellung, sind aber immer als Spieler wählbar.
- Angriffseffizienz = (Punkte − Fehler − geblockt) / Versuche.
- Angriff nach Annahme ist der erste Angriff eines Teams direkt nach seiner
  Annahme. Alle späteren Angriffe, auch nach überspielter Annahme oder
  Blockabpraller, und alle des aufschlagenden Teams sind Gegenangriffe. Fehlt
  die Annahme beim annehmenden Team, bleibt der Angriff „nicht zugeordnet“.
- Annahme positiv = `#` und `+`, perfekt = `#`.

## Beachvolleyball

- Der Umschalter Halle/Beach in der Kopfzeile trennt Spiele, Teams, Saison und
  Wettbewerbe. Neues entsteht im gewählten Bereich. Das Gerät merkt sich den
  zuletzt benutzten; ein direkt geöffnetes Spiel wechselt in seinen Bereich.
- Die gemeinsamen Wettbewerbe älterer Versionen werden beim Update und beim
  Import dort übernommen, wo Spiele sie benutzen, unbenutzte in der Halle.
- Die Halle ist blau, Beach orange. Die Farben stehen in `src/css/app.scss`.
- Eine Sicherung enthält immer beide Bereiche.
- Ein Beach-Team
  besteht aus genau zwei Spielern; eine neue Paarung ist ein neues Team.
- Jede Person steht einmal unter „Teams“ → „Spieler“; ein Paar wird aus zwei
  Personen gebildet. Gleichnamige schlägt die App zum Zusammenführen vor, außer
  sie standen schon im selben Spiel. Zusammenführen verknüpft nur die
  Kennungen, Spiele bleiben unverändert, und es lässt sich wieder trennen.
- Die Saison wertet wahlweise eine Person über alle Partner aus (Vergleich je
  Partner, Auswahl eines Partners) oder ein festes Paar.
- Gespielt wird ein einzelner Satz bis 21 oder zwei Gewinnsätze (21, 21, 15),
  jeweils mit zwei Punkten Abstand.
- Je Satz wird festgelegt, wer bei jedem Team zuerst aufschlägt. Danach wechseln
  sich beide bei jedem neuen Aufschlagrecht ab.
- Die App meldet den Seitenwechsel nach je 7 Punkten, im Entscheidungssatz nach
  je 5.
- Vorschläge: Wer annimmt oder abwehrt, greift an, der Partner spielt zu.
- Angriffsarten: hart, Cut, Longline-Shot, Diagonal-Shot, Poke.
- Statt der Rotation gibt es Side-out je Annahmespieler und Breakpunkte je
  Aufschläger. Wechsel, Läufer und Libero entfallen.
- Eine Beach-Saison ist das Kalenderjahr.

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
- Videos sind nicht enthalten, nur Teams, Spiele, Aktionen, Wettbewerbe,
  Beach-Spieler und Playlists.

- Beim Import werden Einträge verglichen: Neues und Neueres wird übernommen. Was
  hier neuer ist oder kein Änderungsdatum hat, bleibt, außer man wählt
  „ersetzen“. Bevor etwas überschrieben wird, sichert die App den bisherigen
  Stand, ohne Ordner als Download.

## Mehrere Tabs

- Gespeicherte Änderungen erscheinen sofort in allen offenen Tabs.
- Beruht eine Eingabe trotzdem auf einem veralteten Stand, wird sie nicht
  gespeichert. Die App zeigt einen Hinweis und den aktuellen Stand.

## Spracheingabe

- Gedacht für das Scouten nach dem Spiel, neben den Tasten. `M` oder das
  Mikrofon schaltet sie ein; danach hört sie zu, bis man sie ausschaltet.
- Eine Ansage besteht aus Nummer oder Name, Aktion und Bewertung, zum Beispiel
  „Sieben, Angriff, Punkt“. Die Bewertung speichert die Aktion, danach kann
  gleich die nächste folgen. Weitere Beispiele stehen unter „Tastenkürzel“.
- Ansagen, Tasten und Maus füllen dieselbe Auswahl. Ungesagtes ergänzt der
  Vorschlag. Ohne Team gilt das vorgeschlagene, bei Aufschlag und Annahme das
  aufschlagende oder annehmende, bei einem Namen das Team des Spielers.
- Gespeichert wird nur, was vollständig und eindeutig ist. Sonst nennt die App
  den Grund und behält, was sie verstanden hat. Eine Aktion ohne Spieler
  verlangt das Wort „unbekannt“.
- „Von vier“ ist eine Zone, „von der Vier“ der Spieler mit dieser Nummer.
- Als Videozeit gilt der Beginn der Ansage. Bei mehreren Aktionen in einer
  Ansage wird die Zeit nach der Lage im Satz geschätzt.
- Erkannt wird ausschließlich auf dem Gerät, der Ton verlässt es nicht. Nötig
  sind ein aktuelles Chrome oder Edge am Computer und einmal Internet für das
  deutsche Sprachpaket.
- Mit Ton Kopfhörer benutzen, sonst hört das Mikrofon das Video mit.
- Wörter und übliche Verhörer stehen in `src/domain/speech.ts`.

## Aktionen nachtragen

1. In der Aktionsliste beim Eintrag davor auf „Danach nachtragen“ klicken, oder
   ganz unten auf „Am Satzanfang nachtragen“. Das geht auch in früheren Sätzen.
2. Wie gewohnt eingeben. Spielstand, Rotation und Vorschläge gelten für diese
   Stelle; mehrere Einträge hintereinander sind möglich.
3. Mit „Fertig“ oder Esc zurück ans Ende des Spiels.

Ohne laufendes Video erhält der Eintrag eine Zeit zwischen seinen Nachbarn.

## Korrigieren

- Bearbeiten ändert Team, Spieler, Aktion, Bewertung, Angriffsart, Zonen und
  Videozeit. Eine von Hand gesetzte Videozeit verschiebt sich beim späteren
  Verknüpfen nicht mehr.
- Rückgängig und Löschen lassen sich bis zur nächsten Eingabe wiederherstellen.
- Beim Scouten und in der Auswertung erscheint ein Hinweis, wenn ein Satz nach
  seinem Ende noch Einträge hat, ein früherer Satz keinen Sieger hat oder ein
  Satz folgt, obwohl das Spiel schon entschieden war.

## Auswertung über mehrere Spiele

- Unter „Saison“ für jedes Team mit Spielen, auch für Gegner. Eine Saison läuft
  vom 1. Juli bis 30. Juni (Beach: Kalenderjahr).
- Wettbewerbe sind je Bereich frei bearbeitbar (Spieleliste → „Wettbewerbe“ oder im
  Spiel). Umbenennen wirkt auf alle Spiele. Nach dem Löschen gelten die Spiele
  als „Ohne Wettbewerb“.
- Auswahl nach Zeitraum und Wettbewerb, einzelne Spiele lassen sich abwählen.
- Spieler werden über ihre Kennung aus der Teamverwaltung zusammengeführt. Wer
  dort gelöscht und neu angelegt wird, zählt als neue Person.
- Quoten werden aus allen Aktionen berechnet, nicht als Mittel der Spiele.
- Spiele der Stufe „Einfach“ zählen mit; bei gemischten Stufen erscheint ein
  Hinweis.

## Angriffe auswerten

- Im Reiter „Angriff“ eines Spiels und unter „Saison“, für das Team oder einen
  Spieler: nach Annahme (auch je Annahmequalität), Gegenangriff und Angriffsart.
- Angriffsarten gibt es nur in der Stufe „Detailliert“.

## Clip-Playlists

- In der Auswertung eines Spiels unter „Videoclips“ einzelne oder alle
  gefilterten Aktionen in eine Playlist übernehmen. Sie kann Clips aus mehreren
  Spielen enthalten, aber nur aus einem Bereich (Halle oder Beach).
- Unter „Playlists“ abspielen, sortieren und je Clip Notiz, Vor- und Nachlauf
  ändern. Die Notiz steht beim Abspielen unter dem Video.
- Ein Clip verweist auf die Aktion. Korrekturen im Spiel gelten sofort auch
  hier. Ist die Aktion gelöscht, bleibt der Clip mit Hinweis stehen.
- Clips ohne Video oder Videozeit werden beim Abspielen übersprungen. Fehlt nur
  die Freigabe der Videodatei, wartet die Wiedergabe auf „wieder verbinden“.

## Weitergeben

- CSV: Spielertabelle des gewählten Teams und Satzes, für deutsches Excel.
- Drucken / PDF: Spielertabellen, Angriff und Rotation aller erfassten Teams.

## Live erfassen und Video später verknüpfen

1. Ohne Video scouten; jede Aktion erhält die Uhrzeit.
2. Später das Video laden und zu einer bekannten Aktion spulen.
3. In der Aktionsliste das Kettensymbol klicken. Diese und die folgenden
   Live-Aktionen erhalten ihre Videozeit. Bei Schnitten im Video, etwa in der
   Satzpause, an der ersten Aktion danach wiederholen.

## Noch offen

- Mehrere Videodateien pro Spiel.
- Einwilligung der Spielerinnen und Spieler bei Weitergabe von Namen und Videos.
