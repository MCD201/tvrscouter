# TVRScouter (scoutingtool)

Volleyball-Scouting am Laptop: Spiele per Video oder live erfassen und auswerten.
Alle Daten bleiben lokal im Browser. Entscheidungen, Bedienung und offene Punkte
stehen in [docs/KONZEPT.md](docs/KONZEPT.md).

## Install the dependencies

```bash
pnpm install
# or: yarn/npm/bun install
```

### Start the app in development mode (HMR, error reporting, etc.)

```bash
quasar dev
```

### Run the tests and type checks

```bash
npm test
npm run typecheck
```

### Format & Lint the files

```bash
pnpm run lint
# or: yarn/npm/bun run lint
```

...or just check formatting & linting:

```bash
pnpm run lint:check
# or: yarn/npm/bun run lint:check
```

### Build the app for production

```bash
quasar build
```

### Customize the configuration

See [Configuring quasar.config.js](https://v2.quasar.dev/quasar-cli-vite/quasar-config-file).
