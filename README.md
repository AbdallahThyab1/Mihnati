# مهنتي · Mihnati

Arabic-first local services for Palestine, built with Expo SDK 57, Expo Router, TypeScript and Supabase. This checkout is under development. The approved staging API is reachable but lacks required 2.0 fields and functions. Read [release status](docs/production/STATUS.md) before using it. No public release is approved.

## Local Windows development

Use Node 24 and npm. A new checkout needs `npm ci --ignore-scripts`. Preserve the lockfile. Use `npx expo install` for SDK packages. Keep real credentials out of Git, screenshots and terminal transcripts.

Start a dedicated local Supabase stack with Docker and the pinned CLI using `npx --no-install supabase start`. Keep CLI output private. The stack should have no link to a hosted project. Migrations create the service taxonomy without providers. Do not load the optional historical demo dataset into a shared database.

For a throwaway web test with no backend, run these commands in PowerShell.

```powershell
$env:EXPO_NO_DOTENV = '1'
$env:EXPO_NO_TELEMETRY = '1'
$env:EXPO_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:54321'
$env:EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'local-test'
npm test
npm run lint
npm run typecheck
npm run build:web
python tests/web.py dist
npx expo export --platform android --platform ios --output-dir .expo/mobile
```

The browser harness needs Python Playwright and Chromium. It serves only the exported folder and intercepts network calls. It renders an explicitly marked synthetic provider, never a live account. `npm run test:db` uses a fresh password-protected loopback PostgreSQL cluster and minimal mock Auth and Storage tables. Set `PG_BIN` to the PostgreSQL bin directory if needed. Two concurrent PostgreSQL connections check slot uniqueness before the disposable cluster shuts down. The default test excludes the PostGIS migration. On a machine with PostGIS installed set $env:TEST_POSTGIS = '1' before running the database tests to include it. Test results do not certify the full Supabase stack.

For interactive development, open a fresh shell. Use the names in `.env.example` with local-only values in `.env.local`. Preserve any existing `.env`. Verify the target before signing in. Android emulators typically need a host-visible address instead of loopback. Start with `npm run dev` for localhost. A native development build must include SecureStore, maps, media and location modules. App signing, native map provisioning and device tests remain open.

## Appearance and assets

The first launch uses dark mode. The sun or moon control switches appearance and saves it on that device. The language control saves Arabic or English independently.

The vector master is [mihnati.svg](assets/brand/mihnati.svg). The [1024 px icon](assets/brand/icon.png) is opaque. Android has separate adaptive and monochrome layers. The splash mark, favicon and touch icon share the same geometry. Build inputs are checked in. To regenerate them use `node scripts/brand.cjs` with an existing Playwright installation and Chromium. PLAYWRIGHT_PATH can point to the installed Playwright package. The web map loads a simplified regional [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) overview only if street tiles fail.

## Code map

- `src/app` contains the active route tree. `src/features` contains the bilingual shell and feature modules. Earlier `src/screens`, mock datasets and legacy adapters remain for migration reference. Do not import demo fallbacks into active routes.
- Web uses bundled Leaflet with attributed OSM tiles. Native uses react-native-maps. The viewport and category inputs go to the same discovery RPC.
- Supabase migrations own access, listing state, booking transitions, reviews, inbox and financial read models. Edge Functions handle optional intent extraction, private media and account closure.
- [Operations and recovery](docs/production/OPERATIONS.md) covers roles, configuration, remaining checks and rollback.
