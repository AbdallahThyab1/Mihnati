<div align="center">

![Mihnati](https://capsule-render.vercel.app/api?type=waving&color=gradient&height=220&section=header&text=Mihnati&fontSize=70&animation=fadeIn)

# 🛠️ مهنتي · Mihnati

![Typing](https://readme-typing-svg.demolab.com/?font=Fira+Code&size=22&pause=1000&color=36BCF7&center=true&vCenter=true&width=600&lines=Arabic-first+local+services+for+Palestine;Built+with+Expo+and+TypeScript;Powered+by+Supabase;Currently+under+development)

[Overview](#-overview) •
[Features](#-features) •
[Architecture](#️-architecture--technical-decisions) •
[Getting Started](#-getting-started) •
[Testing](#-testing) •
[Roadmap](#️-roadmap)

</div>

---

## 📌 Overview

Mihnati is an Arabic-first app for local services in Palestine, with a bilingual (Arabic / English) interface.

> [!WARNING]
> This checkout is **under development** and **no public release is approved**. The approved staging API is reachable but lacks required 2.0 fields and functions. Read the [release status](docs/production/STATUS.md) before using it.

---

## ✨ Features

- 🌍 **Bilingual interface**: Arabic and English, with the language choice saved on the device
- 🌗 **Appearance control**: dark mode on first launch, with a saved light/dark switch
- 🗺️ **Map-based discovery**: web and native maps feed the same discovery RPC
- 📅 **Bookings and reviews**: listing states, booking transitions and reviews managed in Supabase
- 📥 **Inbox and financial views**: inbox and financial read models
- 🤖 **Intent extraction**: optional, through Edge Functions
- 🔐 **Private media and account closure**: handled by Edge Functions

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|------------|
| Framework | Expo SDK 57 |
| Routing | Expo Router |
| Language | TypeScript |
| Backend | Supabase (database, Auth, Storage, Edge Functions) |
| Web maps | Bundled Leaflet with attributed OSM tiles |
| Native maps | `react-native-maps` |
| Testing | `npm test`, PostgreSQL tests, Python Playwright |

---

## 🏗️ Architecture & Technical Decisions

### Project Structure

```text
.
├── src/
│   ├── app/            # Active route tree
│   ├── features/       # Bilingual shell and feature modules
│   └── screens/        # Earlier screens, kept for migration reference
├── supabase/           # Migrations and Edge Functions
├── scripts/            # Tooling
├── tests/              # Web browser harness
├── docs/production/    # Release status and operations
└── .env.example        # Environment variable names
```

> [!IMPORTANT]
> Earlier `src/screens`, mock datasets and legacy adapters remain for migration reference only. **Do not import demo fallbacks into active routes.**

### Key Decisions

**One discovery path for web and native**

> Web uses Leaflet and native uses `react-native-maps`, while the viewport and category inputs go to the same discovery RPC.

**Migrations own the business rules**

> Supabase migrations control access, listing state, booking transitions, reviews, inbox and financial read models.

**Resilient web map**

> A simplified regional [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) overview loads only if street tiles fail.

---

## 🚀 Getting Started

### Prerequisites

- Node.js 24 and npm
- Docker (for the local Supabase stack)

### Installation

```bash
npm ci --ignore-scripts
```

- Preserve the lockfile.
- Use `npx expo install` for SDK packages.
- Keep real credentials out of Git, screenshots and terminal transcripts.

### Local Supabase

```bash
npx --no-install supabase start
```

- Keep the CLI output private.
- The stack should have no link to a hosted project.
- Migrations create the service taxonomy without providers.
- Do not load the optional historical demo dataset into a shared database.

### Interactive Development

1. Open a fresh shell.
2. Put local-only values in `.env.local`, using the names in `.env.example`. Preserve any existing `.env`.
3. Verify the target before signing in.
4. Start the app:

```bash
npm run dev
```

> [!NOTE]
> Android emulators typically need a host-visible address instead of loopback. A native development build must include SecureStore, maps, media and location modules.

---

## 🧪 Testing

### Web test without a backend

Run in **PowerShell**:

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

The browser harness needs Python Playwright and Chromium. It serves only the exported folder, intercepts network calls and renders an explicitly marked synthetic provider, never a live account.

### Database tests

```powershell
npm run test:db
```

This uses a fresh, password-protected loopback PostgreSQL cluster with minimal mock Auth and Storage tables. Two concurrent connections check slot uniqueness before the disposable cluster shuts down. Set `PG_BIN` to the PostgreSQL `bin` directory if needed.

The PostGIS migration is excluded by default. If PostGIS is installed, include it with:

```powershell
$env:TEST_POSTGIS = '1'
npm run test:db
```

> [!NOTE]
> These test results do not certify the full Supabase stack.

---

## 🗺️ Roadmap

Open before any release:

- [ ] Add the required 2.0 fields and functions to the staging API
- [ ] App signing
- [ ] Native map provisioning
- [ ] Device tests
- [ ] Remaining checks in [Operations](docs/production/OPERATIONS.md)

---

## 📚 Documentation

- 📊 [Release Status](docs/production/STATUS.md)
- ⚙️ [Operations & Recovery](docs/production/OPERATIONS.md): roles, configuration, remaining checks and rollback

---

## 📞 Contact

**Abdallah Thyab**, Computer Engineering Student & Software Engineering Learner

- 📧 [1abdallahthyab@gmail.com](mailto:1abdallahthyab@gmail.com)
- 💼 [LinkedIn](https://www.linkedin.com/in/abdallah-thyab-dev/)
- 🐙 [GitHub](https://github.com/AbdallahThyab1)
- 🌐 [Portfolio](https://abdallah-thyab.netlify.app/)

---

## 📄 License

© 2026 Abdallah Thyab. All rights reserved.

![Footer](https://capsule-render.vercel.app/api?type=waving&color=gradient&height=120&section=footer)
