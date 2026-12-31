export default {
  common: {
    save: "Speichern",
    cancel: "Abbrechen",
    delete: "Löschen",
    edit: "Bearbeiten",
    close: "Schließen",
    all: "Alle",
    unknownPlayer: "Ohne Spieler",
    notFound: "Dieses Spiel gibt es nicht (mehr).",
    conflict:
      "In einem anderen Tab geändert. Deine letzte Änderung wurde nicht gespeichert, bitte wiederhole sie.",
    saveFailed: "Speichern fehlgeschlagen. Bitte eine Sicherung exportieren."
  },
  update: {
    available: "Eine neue Version ist verfügbar.",
    reload: "Jetzt aktualisieren",
    later: "Später"
  },
  nav: {
    matches: "Spiele",
    teams: "Teams",
    season: "Saison",
    playlists: "Playlists",
    scout: "Scouten",
    analysis: "Auswertung"
  },
  backup: {
    menu: "Datensicherung",
    active: "Automatisch gesichert",
    paused: "Sicherung pausiert",
    autoOn: "Automatische Sicherung in „{folder}“",
    autoOff: "Automatische Sicherung ist aus",
    unsupported:
      "Die automatische Sicherung gibt es nur in Chrome und Edge am Computer.",
    setup: "Automatisch in Ordner sichern",
    changeFolder: "Anderen Ordner wählen",
    disable: "Automatische Sicherung ausschalten",
    resume: "Sicherung fortsetzen",
    folderFailed: "Der Ordner konnte nicht verwendet werden.",
    permission:
      "Die automatische Sicherung in „{folder}“ ist pausiert. Der Browser braucht erneut deine Erlaubnis.",
    writeFailed:
      "Die automatische Sicherung in „{folder}“ ist fehlgeschlagen. Gibt es den Ordner noch?",
    reminder:
      "Deine Spiele sind nur in diesem Browser gespeichert und nicht aktuell gesichert.",
    last: "Zuletzt gesichert: {time}",
    today: "heute, {time}",
    never: "Noch nie gesichert",
    export: "Sicherung exportieren",
    import: "Sicherung importieren",
    plan: {
      added:
        "Neu: {teams} Teams, {matches} Spiele, {competitions} Wettbewerbe, {persons} Beach-Spieler, {playlists} Playlists.",
      newer:
        "In der Sicherung neuer: {teams} Teams, {matches} Spiele, {competitions} Wettbewerbe, {persons} Beach-Spieler, {playlists} Playlists.",
      conflicts:
        "Hier neuer oder Alter unbekannt: {teams} Teams, {matches} Spiele, {competitions} Wettbewerbe, {persons} Beach-Spieler, {playlists} Playlists."
    },
    keep: "Diese hier behalten",
    replace: "Durch die Sicherung ersetzen",
    upToDate: "Alles aus dieser Sicherung ist schon vorhanden.",
    snapshotFailed:
      "Import abgebrochen: Der bisherige Stand konnte nicht gesichert werden.",
    done: "Import abgeschlossen.",
    invalid: "Die Datei ist keine gültige TVRScouter-Sicherung."
  },
  side: { home: "Heim", away: "Gast" },
  discipline: { indoor: "Halle", beach: "Beach" },
  position: {
    S: "Zuspiel",
    OH: "Außenangriff",
    MB: "Mittelblock",
    OP: "Diagonal",
    L: "Libero",
    BL: "Block",
    DF: "Abwehr"
  },
  competitions: {
    manage: "Wettbewerbe",
    title_indoor: "Hallen-Wettbewerbe bearbeiten",
    title_beach: "Beach-Wettbewerbe bearbeiten",
    name: "Name",
    add: "Wettbewerb hinzufügen",
    usage: "{n} Spiele",
    empty: "Keine Wettbewerbe angelegt.",
    invalid: "Jeder Wettbewerb braucht einen eigenen Namen.",
    orphaned:
      "Beim Speichern stehen {n} Spiele ohne Wettbewerb da. Die Spiele selbst bleiben erhalten.",
    none: "Ohne Wettbewerb"
  },
  level: { simple: "Einfach", medium: "Mittel", detailed: "Detailliert" },
  skill: {
    serve: "Aufschlag",
    receive: "Annahme",
    set: "Zuspiel",
    attack: "Angriff",
    block: "Block",
    dig: "Abwehr"
  },
  attackType: {
    hard: "Hart",
    roll: "Leger",
    tip: "Finte",
    cut: "Cut",
    line: "Longline-Shot",
    cross: "Diagonal-Shot",
    poke: "Poke"
  },
  quality: {
    serve: {
      perfect: "Ass",
      good: "Sehr gut",
      ok: "Neutral",
      poor: "Schwach",
      slash: "Überspielt",
      error: "Fehler"
    },
    receive: {
      perfect: "Perfekt",
      good: "Gut",
      ok: "Neutral",
      poor: "Schwach",
      slash: "Überspielt",
      error: "Fehler"
    },
    set: {
      perfect: "Perfekt",
      good: "Gut",
      ok: "Neutral",
      poor: "Schwach",
      slash: "",
      error: "Fehler"
    },
    attack: {
      perfect: "Punkt",
      good: "Druckvoll",
      ok: "Neutral",
      poor: "Schwach",
      slash: "Geblockt",
      error: "Fehler"
    },
    block: {
      perfect: "Punkt",
      good: "Gut",
      ok: "Neutral",
      poor: "Schwach",
      slash: "",
      error: "Fehler"
    },
    dig: {
      perfect: "Perfekt",
      good: "Gut",
      ok: "Neutral",
      poor: "Schwach",
      slash: "",
      error: "Fehler"
    }
  },
  teams: {
    title: "Teams",
    add: "Team anlegen",
    empty_indoor:
      "Noch keine Hallenteams. Lege zuerst die beteiligten Mannschaften an.",
    empty_beach:
      "Noch keine Beach-Teams. Lege zuerst die beteiligten Paare an.",
    name: "Teamname",
    players: "Kader",
    playerCount: "{n} Spieler",
    addPlayer: "Spieler hinzufügen",
    number: "Nr.",
    playerName: "Name",
    position: "Position",
    duplicate:
      "Trikotnummern müssen eindeutig sein und zwischen 1 und 99 liegen.",
    deleteConfirm:
      "Team „{name}“ löschen? Bereits angelegte Spiele bleiben erhalten."
  },
  people: {
    title: "Spieler",
    hint: "Jede Person nur einmal. Die Saison wertet sie über alle Partner aus.",
    add: "Spieler anlegen",
    edit: "Spieler bearbeiten",
    name: "Name",
    unnamed: "Ohne Name",
    with: "mit {partners}",
    noTeam: "Noch in keinem Team",
    choose: "Spieler",
    create: "Neuer Spieler …",
    known:
      "Diesen Namen gibt es schon ({partners}). Dieselbe Person bitte aus der Liste wählen.",
    fixed:
      "Eine neue Paarung ist ein neues Team. Namen änderst du unter „Spieler“.",
    twice: "Bitte zwei verschiedene Spieler wählen.",
    suggest: "{name} gibt es zweimal: {first} und {second}. Dieselbe Person?",
    merge: "Zusammenführen",
    distinct: "Verschiedene",
    merged: "Zusammengeführt. Trennen geht jederzeit beim Bearbeiten.",
    mergeWith: "Mit derselben Person zusammenführen",
    linked: "Zusammengeführt mit",
    separate: "Trennen",
    deleteConfirm: "Spieler „{name}“ löschen?"
  },
  matches: {
    title: "Spiele",
    add: "Spiel anlegen",
    editTitle: "Spiel bearbeiten",
    empty_indoor: "Noch keine Hallenspiele angelegt.",
    empty_beach: "Noch keine Beach-Spiele angelegt.",
    needTeams_indoor: "Lege zuerst zwei Hallenteams an.",
    needTeams_beach: "Lege zuerst zwei Beach-Teams an.",
    shared: "Ein Spieler steht in beiden Teams.",
    date: "Datum",
    home: "Heimteam",
    away: "Gastteam",
    competition: "Wettbewerb",
    bestOf: "Modus",
    bestOf1: "1 Satz",
    bestOf3: "2 Gewinnsätze",
    bestOf5: "3 Gewinnsätze",
    level: "Detailtiefe",
    scouted: "Im Detail erfassen",
    both: "Beide Teams",
    refresh: "Kader aus Teamverwaltung übernehmen",
    refreshed: "Kader aktualisiert.",
    deleteConfirm: "Spiel „{name}“ mit allen Aktionen löschen?"
  },
  set: {
    label: "Satz {n}",
    start: "Satz {n} starten",
    edit: "Aufstellung",
    order: "Aufschlagfolge",
    firstServe: "Erster Aufschlag",
    firstServer: "Erster Aufschläger {team}",
    beachHint:
      "Danach wechseln sich beide Spieler bei jedem neuen Aufschlagrecht ab.",
    setter: "Zuspieler (Läufer)",
    lineupHint: "Startaufstellung, Position 1 schlägt zuerst auf.",
    duplicate: "Ein Spieler steht mehrfach in der Aufstellung.",
    noSetter: "Ohne Zuspieler gibt es keine Rotationsanalyse.",
    remove: "Leeren Satz entfernen",
    won: "Satz an {team}",
    matchWon: "Spiel an {team}"
  },
  scout: {
    rotation: "Läufer {n}",
    server: "Aufschlag: {player}",
    sideChange: "Seitenwechsel",
    point: "Punkt {team}",
    substitution: "Wechsel",
    out: "Raus",
    in: "Rein",
    undo: "Rückgängig",
    redo: "Wiederherstellen",
    log: "Aktionen",
    insertAfter: "Danach nachtragen",
    insertStart: "Am Satzanfang nachtragen",
    insertHere: "Hier wird nachgetragen",
    insertTitle: "Nachtragen in Satz {n}",
    insertHint:
      "Spielstand und Aufstellung gelten für die markierte Stelle. Mit Video vorher zur Aktion spulen.",
    insertDone: "Fertig",
    insertSetOver: "An dieser Stelle ist der Satz schon beendet.",
    emptyLog: "Noch keine Aktionen in diesem Satz.",
    pointEvent: "Punkt",
    subEvent: "{out} → {in}",
    zones: "Zonen: {start} → {end}",
    zonesHint: "Start links, Ziel rechts anklicken",
    shortcuts: "Tastenkürzel",
    editAction: "Aktion bearbeiten",
    player: "Spieler",
    skill: "Aktion",
    quality: "Bewertung",
    attackType: "Angriffsart",
    videoTime: "Videozeit (Min:Sek)",
    videoTimeInvalid: "Bitte als Min:Sek angeben, zum Beispiel 12:34.",
    videoTimeNow: "Aktuelle Stelle",
    deleteConfirm:
      "Eintrag löschen? Spielstand und Rotation werden neu berechnet.",
    sync: "Aktuelle Videostelle zuordnen",
    synced: "Diese und folgende Live-Aktionen sind mit dem Video verknüpft."
  },
  keys: {
    player: "Spieler wählen",
    side: "Team wechseln",
    skills: "Aufschlag, Annahme, Zuspiel, Angriff, Block, Abwehr",
    quality: "Bewertung von # bis = (speichert die Aktion)",
    type: "Angriffsart: hart, leger, Finte",
    beachType: "Angriffsart: hart, Cut, Longline-Shot, Diagonal-Shot, Poke",
    zones: "Nach der Aktionstaste: Start- und Zielzone",
    point: "Punkt ohne Aktion für das gewählte Team",
    play: "Video abspielen oder anhalten",
    seek: "5 Sekunden zurück oder vor",
    rate: "Langsamer oder schneller",
    undo: "Letzten Eintrag rückgängig machen",
    redo: "Entfernten Eintrag wiederherstellen",
    substitution: "Wechsel eintragen",
    escape: "Eingabe verwerfen, sonst Nachtragen beenden",
    speech: "Spracheingabe ein- oder ausschalten"
  },
  speech: {
    title: "Spracheingabe",
    listening: "Hört zu. Zum Beispiel: „Sieben, Angriff, Punkt“",
    loading:
      "Wird vorbereitet. Beim ersten Mal lädt der Browser das deutsche Sprachpaket.",
    ignored: "Nicht als Ansage erkannt.",
    incomplete: "Übernommen, die Bewertung fehlt noch.",
    help: "Die Bewertung speichert die Aktion. Ungesagtes ergänzt der Vorschlag oder eine Taste. Beim Scouten mit Ton Kopfhörer benutzen, sonst hört das Mikrofon das Video mit.",
    failure: {
      unsupported:
        "Dieser Browser kann Sprache nicht auf dem Gerät erkennen. Am Computer geht es mit aktuellem Chrome oder Edge.",
      noLanguage:
        "Das deutsche Sprachpaket ist nicht verfügbar oder ließ sich nicht laden.",
      denied: "Der Zugriff auf das Mikrofon ist nicht erlaubt.",
      noMicrophone: "Kein Mikrofon gefunden.",
      failed: "Die Spracherkennung wurde unerwartet beendet."
    },
    problem: {
      unclear: "Nicht gespeichert, unklar: {value}",
      side: "{value} wird in diesem Spiel nicht erfasst.",
      player: "Nicht eindeutig auf dem Feld: {value}",
      noPlayer: "Es fehlt, wer die Aktion gespielt hat.",
      noSkill: "Es fehlt die Aktion.",
      skill: "{value} ist an dieser Stelle nicht möglich.",
      detail: "Zone oder Angriffsart passt hier nicht.",
      rating: "Diese Bewertung gibt es bei {value} nicht.",
      setOver: "Der Satz ist beendet."
    },
    command: {
      undo: "Rückgängig gemacht",
      redo: "Wiederhergestellt",
      discard: "Eingabe verworfen",
      play: "Video läuft",
      pause: "Video angehalten",
      back: "5 Sekunden zurück",
      forward: "5 Sekunden vor",
      slower: "Langsamer",
      faster: "Schneller"
    },
    example: {
      full: {
        say: "Sieben, Angriff, Punkt",
        result: "Nummer oder Name, Aktion, Bewertung"
      },
      short: {
        say: "Ass",
        result: "Kurzform, wenn der Vorschlag den Rest schon enthält"
      },
      zones: {
        say: "Sieben, Finte von vier nach eins, Punkt",
        result: "Angriffsart und Zonen, nur in der Stufe Detailliert"
      },
      chain: {
        say: "Drei Annahme gut, sieben Angriff Fehler",
        result: "Mehrere Aktionen hintereinander"
      },
      point: { say: "Punkt Heim", result: "Punkt ohne Aktion" },
      undo: {
        say: "Rückgängig",
        result: "Letzten Eintrag entfernen, „Korrektur“ verwirft die Auswahl"
      },
      video: {
        say: "Pause, weiter, zurück, vorwärts",
        result: "Video steuern, einzeln angesagt; auch langsamer, schneller"
      }
    }
  },
  video: {
    choose: "Videodatei wählen",
    youtube: "YouTube-Link",
    youtubeInvalid: "Kein gültiger YouTube-Link.",
    apply: "Übernehmen",
    reconnect: "„{name}“ wieder verbinden",
    live: "Ohne Video werden die Aktionen live mit Uhrzeit erfasst. Das Video lässt sich später verknüpfen.",
    remove: "Video entfernen",
    failed: "Das Video konnte nicht geladen werden.",
    speed: "Tempo"
  },
  season: {
    title: "Auswertung über mehrere Spiele",
    byPerson: "Spieler",
    byTeam: "Team",
    partner: "Partner",
    allPartners: "Alle Partner",
    perPartner: "Je Partner",
    withPartner: "mit {name}",
    partnerHint:
      "Klick auf eine Zeile zeigt nur die Spiele mit diesem Partner.",
    personSideOut:
      "Side-out nach eigener Annahme, Breakpunkt nach eigenem Aufschlag",
    team: "Team",
    period: "Zeitraum",
    current: "Laufende Saison",
    previous: "Vorige Saison",
    all: "Alle Spiele",
    custom: "Eigener Zeitraum",
    from: "Von",
    to: "Bis",
    competitions: "Wettbewerb",
    noMatches_indoor: "Noch keine Hallenspiele angelegt.",
    noMatches_beach: "Noch keine Beach-Spiele angelegt.",
    noneInPeriod: "In dieser Auswahl gibt es keine Spiele.",
    empty: "Für dieses Team wurden in diesen Spielen keine Aktionen erfasst.",
    mixed:
      "Enthält Spiele der Stufe „Einfach“. Dort gibt es nur drei Bewertungen, Quoten wie „Annahme positiv“ sind daher nur eingeschränkt vergleichbar.",
    trend: "Verlauf",
    metric: "Kennzahl",
    wholeTeam: "Ganzes Team",
    matches: "Spiele ({n} von {total} ausgewertet)",
    against: "gegen {team}",
    attempts: "{n} Versuche",
    noTrend: "Für diese Kennzahl gibt es in diesen Spielen keine Werte.",
    playerHint: "Klick auf eine Zeile zeigt Angriff und Verlauf des Spielers.",
    include: "Spiel gegen {team} einbeziehen",
    open: "Auswertung des Spiels öffnen",
    file: "Saison"
  },
  metric: {
    efficiency: "Angriffseffizienz",
    killRate: "Angriffsquote",
    positive: "Annahme positiv",
    perfect: "Annahme perfekt",
    serveErrors: "Aufschlagfehlerquote",
    aces: "Asse",
    blocks: "Blockpunkte",
    points: "Punkte",
    errors: "Fehler"
  },
  playlists: {
    title: "Playlists",
    create: "Playlist anlegen",
    rename: "Playlist umbenennen",
    name: "Name",
    empty:
      "Noch keine Playlists. Clips sammelst du in der Auswertung eines Spiels unter „Videoclips“.",
    deleteConfirm: "Playlist „{name}“ löschen? Die Spiele bleiben erhalten.",
    notFound: "Diese Playlist gibt es nicht (mehr).",
    noClips:
      "Noch keine Clips. Füge sie in der Auswertung eines Spiels unter „Videoclips“ hinzu.",
    addAll: "Alle in Playlist",
    addOne: "In Playlist übernehmen",
    addTitle: "In Playlist übernehmen ({n})",
    playlist: "Playlist",
    new: "Neue Playlist …",
    newName: "Name der neuen Playlist",
    note: "Notiz",
    add: "Übernehmen",
    added: "{n} in „{name}“ übernommen.",
    skipped: "{n} schon enthalten.",
    editClip: "Clip bearbeiten",
    removeClip: "Aus der Playlist entfernen",
    up: "Nach oben",
    down: "Nach unten",
    previous: "Voriger Clip",
    next: "Nächster Clip",
    gone: "Diese Aktion gibt es nicht mehr.",
    noVideo: "Kein Video",
    unplayable: "{n} ohne Video oder Videozeit"
  },
  issues: {
    title: "Bitte prüfen",
    overrun:
      "Satz {n} war bei {score} beendet, danach gibt es noch Einträge ({count}).",
    unfinished:
      "Satz {n} hat bei {score} keinen Sieger, obwohl ein weiterer Satz folgt.",
    surplus: "Satz {n} folgt, obwohl das Spiel vorher schon entschieden war.",
    show: "Satz {n} zeigen"
  },
  analysis: {
    players: "Spieler",
    attack: "Angriff",
    origin: "Herkunft",
    afterReception: "Nach Annahme",
    receptionQuality: "Annahme: {quality}",
    counterAttack: "Gegenangriff",
    unassigned: "Nicht zugeordnet",
    withoutType: "Ohne Angriffsart",
    attempts: "Versuche",
    noAttacks: "Für diese Auswahl gibt es keine Angriffe.",
    attackHint:
      "„Nach Annahme“ ist der erste Angriff direkt nach der eigenen Annahme. Alle weiteren Angriffe und die des aufschlagenden Teams zählen als Gegenangriff.",
    unassignedHint: "Nicht zugeordnet: Die Annahme davor wurde nicht erfasst.",
    rotation: "Rotation",
    directions: "Richtungen",
    clips: "Videoclips",
    csv: "CSV",
    csvFor: "Statistik {team}",
    csvFailed: "Die Datei konnte nicht gespeichert werden.",
    print: "Drucken / PDF",
    set: "Satz",
    team: "Team",
    points: "Pkt.",
    errors: "Fehler",
    total: "Ges.",
    aces: "Asse",
    positive: "Positiv",
    perfect: "Perfekt",
    kills: "Pkt.",
    blocked: "Gebl.",
    killRate: "Quote",
    efficiency: "Effizienz",
    sum: "Gesamt",
    empty: "Für diese Auswahl gibt es keine Aktionen.",
    playerHint: "Klick auf eine Zeile zeigt die Videoclips.",
    setterPosition: "Läufer",
    sideOut: "Side-out",
    breakPoint: "Breakpunkt",
    ofTotal: "{part} von {total}",
    noRotation:
      "Keine Rotationsdaten. Dafür müssen Aufstellung und Zuspieler eingetragen sein.",
    noSideOut: "Noch keine Ballwechsel erfasst.",
    sideOutHint:
      "Side-out zählt beim annehmenden, Breakpunkt beim aufschlagenden Spieler. Gesamt enthält auch Ballwechsel ohne erfasste Annahme, etwa Aufschlagfehler des Gegners.",
    from: "Von Zone",
    to: "In Zone",
    count: "Anzahl",
    withoutZones: "{n} Aktionen ohne vollständige Zonen sind nicht enthalten.",
    noDirections:
      "Keine Zonen erfasst. Zonen gibt es in der Stufe „Detailliert“.",
    before: "Vorlauf (s)",
    after: "Nachlauf (s)",
    playAll: "Alle abspielen",
    stop: "Stopp",
    noTime: "Ohne Videozeit",
    clipCount: "{n} Clips"
  }
};
