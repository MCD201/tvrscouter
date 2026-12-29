# TVRScouter (scoutingtool)

Volleyball- und Beachvolleyball-Scouting am Laptop: Spiele per Video oder live erfassen und auswerten.
Alle Daten bleiben lokal im Browser. Entscheidungen, Bedienung und offene Punkte
stehen in [docs/KONZEPT.md](docs/KONZEPT.md).

## Installieren

```bash
npm ci
npm ci --prefix src-pwa
npm ci --prefix src-electron --ignore-scripts
```

Die beiden Unterordner haben eigene Pakete. Ohne sie schlagen Typprüfung, Lint
und Build fehl.

### Entwickeln

```bash
npm run dev
```

### Tests und Typprüfung

```bash
npm test
npm run typecheck
```

### Formatieren und Lint

```bash
npm run lint
```

Nur prüfen, ohne Dateien zu ändern:

```bash
npm run lint:check
```

### Build (PWA)

```bash
npm run build
```

Das Ergebnis liegt in `dist/pwa` und muss über https (oder `localhost`)
ausgeliefert werden. Liegt die App in einem Unterordner, vorher die Variable
`PUBLIC_PATH` setzen, zum Beispiel `/tvrscouter/`.

### Veröffentlichen

Jeder Push auf `main` prüft, baut und veröffentlicht die App über
`.github/workflows/deploy.yml` auf GitHub Pages. Pull Requests durchlaufen
dieselben Prüfungen (`check.yml`), ohne zu veröffentlichen. Einmalig nötig: im Repository
unter Settings → Pages als Source „GitHub Actions“ wählen.

### Konfiguration

Siehe [Configuring quasar.config.js](https://v2.quasar.dev/quasar-cli-vite/quasar-config-file).
