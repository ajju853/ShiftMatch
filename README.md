<p align="center">
  <img src="https://img.shields.io/badge/version-1.0.0-blue.svg" alt="Version" />
  <img src="https://img.shields.io/badge/platform-web%20%7C%20ios%20%7C%20android-brightgreen.svg" alt="Platform" />
  <img src="https://img.shields.io/badge/typescript-strict-3178C6.svg" alt="TypeScript" />
  <img src="https://img.shields.io/badge/license-MIT-green.svg" alt="License" />
</p>

<h1 align="center">ShiftMatch</h1>
<p align="center"><strong>Tinder-style shift-finding platform for gig workers</strong><br />
Swipe shifts. Match instantly. Start earning.</p>

---

## Table of Contents

- [Quick Start](#quick-start)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Design System](#design-system)
- [Architecture](#architecture)
- [Testing](#testing)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License](#license)

---

## Quick Start

Frontend ab asli backend se juda hai (mock data nahi hai), isliye pehle
backend chalao, phir frontend.

```bash
# 1) Backend (FastAPI, port 8000) — pehle terminal me
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
cp .env.example .env
.venv/bin/uvicorn app.main:app --reload --port 8000
# API docs: http://localhost:8000/docs

# 2) Frontend (web, port 8080) — doosre terminal me
npm install
npm run web
```

> **Dev OTP**: Backend dev mode me asli SMS nahi jaata. OTP request ke
> response me `dev_otp` aata hai aur app ki OTP screen par `__DEV__` me
> "DEV MODE OTP" label ke saath dikhta hai. Production me MSG91 key lagegi,
> tab OTP sirf SMS se jayega.
>
> **API URL**: `src/constants/config.ts` me hai — web/iOS simulator ke liye
> `http://localhost:8000`, Android emulator ke liye `http://10.0.2.2:8000`,
> asli phone ke liye computer ka LAN IP lagao.
>
> **Poora flow test**: backend chalte hue `node scripts/smoke-test.mjs`
> chalao — employer signup se fees tak sab verify ho jayega.

```bash
# Type check + lint + tests
npx tsc --noEmit
npm run lint
npm test

# Web production build
npx webpack --mode production
```

> **Note**: `android/` aur `ios/` native folders abhi generate nahi hue
> hain, isliye `run-android` / `run-ios` abhi nahi chalega — abhi web hi
> chalta hai. Ye agla phase hai.

---

## Features

### For Workers

| Feature | Description |
|---------|-------------|
| **Discover** | Swipe through available shifts — right to like, left to pass, up to super-like |
| **Swipe Cards** | Drag-to-swipe with spring physics, rotation, and visual LIKE/NOPE/SUPER indicators |
| **Card Stack** | 3-card depth effect for tactile browsing |
| **Matches** | Pending/active matches with compatibility score, reconfirm, cancel, rating |
| **Chat** | Real-time messaging (REST + WebSocket), sirf matched pair ke beech |
| **Profile** | Skills, languages, area, expected day rate — sab backend par save |

### Platform

| Feature | Description |
|---------|-------------|
| **Employer** | Shift post karo, candidates score se dekho, accept/reject, attendance, fees ledger |
| **Smart Matching** | Compatibility scoring based on skills and shift requirements |
| **Design System** | Professional blue + green palette, Material 3-inspired cards, consistent typography |
| **Responsive Layout** | TabContainer with per-tab sub-route stacks, icon + label tab bar |
| **Web + Native** | Single codebase targeting web (react-native-web), iOS, and Android |

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Framework** | [React Native](https://reactnative.dev/) 0.73.4 |
| **Language** | [TypeScript](https://www.typescriptlang.org/) (strict mode) |
| **State Management** | [Zustand](https://github.com/pmndrs/zustand) stores (auth, swipe, match, chat, employer) |
| **Navigation** | Custom `TabContainer` with per-tab sub-route stacks |
| **Animations** | React Native `Animated` API — `PanResponder`, spring, timing |
| **Web Renderer** | [react-native-web](https://necolas.github.io/react-native-web/) 0.21 |
| **Bundler** | Webpack 5 with Babel, HMR, `DefinePlugin` |
| **Backend** | Python FastAPI + SQLAlchemy (`backend/`), PostgreSQL prod / SQLite dev |
| **Auth** | Phone OTP (+91), JWT access+refresh rotation, alag Keychain keys |

---

## Project Structure

```
backend/               # FastAPI backend (auth, shifts, matches, chat, fees)
docs/API_CONTRACT.md   # API ka source of truth
scripts/smoke-test.mjs # Poora flow asli backend par test karta hai
src/
├── api/               # Typed API client (auth, shifts, matches, chat)
├── components/
│   ├── common/        # MatchModal
│   ├── layout/        # TabContainer
│   ├── profile/       # SkillsManager
│   └── swipe/         # PremiumSwipeCard, PremiumSwipeDeck
├── constants/         # Colors, theme, config (API URL)
├── navigation/        # AppNavigator, AuthNavigator, Worker/EmployerNavigator
├── screens/
│   ├── auth/          # Login, OTP verification, role selection
│   ├── common/        # Chat (dono role)
│   ├── employer/      # Dashboard, create shift, fees
│   └── worker/        # Discover, matches, profile
├── services/          # Token storage (Keychain), chat WebSocket
├── store/             # Zustand stores (auth, swipe, match, chat, employer)
├── types/             # Backend API shapes (types/api.ts)
├── utils/             # Web-safe haptics stubs
└── web/
    └── mocks/         # AsyncStorage, keychain, screens (web ke liye)
```

---

## Design System

### Color Palette

```
Primary   #2563EB  ●  Professional blue — trust, reliability
Secondary #059669  ●  Growth green — earning, opportunity
Accent    #F59E0B  ●  Amber — sparing highlights
```

### Typography Scale

| Token    | Size   | Weight | Use Case         |
|----------|--------|--------|------------------|
| Display  | 56px   | 800    | Hero text        |
| Title Lg | 34px   | 700    | Section headers  |
| Headline | 20px   | 600    | Card titles      |
| Body     | 16px   | 400    | Primary content  |
| Caption  | 13px   | 500    | Metadata, badges |

### Card Specification

| Property | Value |
|----------|-------|
| Border radius | 16px |
| Shadow | `0 4px 8px rgba(0,0,0,0.10)` (1dp M3) |
| Surface | White, no gradient overlay |
| Content area | 50% bottom, white background |
| Action buttons | Flat circles (red / blue / green) |

---

## Architecture

### State Stores (Zustand)

| Store | Key State | Persistence |
|-------|-----------|-------------|
| `authStore` | User, auth status, role | Tokens Keychain me, user AsyncStorage me |
| `swipeStore` | Score-ranked shift feed, current index | In-memory |
| `matchStore` | Matches, reconfirm, cancel, rating | In-memory |
| `chatStore` | Chat rooms (matched matches), messages, WS | In-memory |
| `employerStore` | Apni shifts, candidates, attendance, fees | In-memory |

### Web Support

The app runs fully on web via `react-native-web`. Platform-specific handling:

| Concern | Web Strategy |
|---------|-------------|
| Animations | `USE_NATIVE_DRIVER` constant — `false` on web, JS driver fallback |
| Shadows | `createShadow()` helper — outputs `boxShadow` CSS on web |
| Storage | In-memory `Map` mock of AsyncStorage |
| Keychain | Service-wise `Map` mock (access/refresh alag keys) |

### Auth Flow

```
App launch
  → Saved session check (Keychain tokens + GET /me, 401 par refresh)
    → Session hai: role ke hisaab se Worker ya Employer tabs
    → Session nahi: Login (+91 phone) → OTP verify
        → Purana user: seedha tabs
        → Naya user: RoleSelection (worker/employer) → wahi OTP dobara
          verify → account banta hai → role wale tabs
  → Logout: refresh token server par revoke + local tokens saaf
```

> Purana `__DEV__` auto-login bypass ab `DEV_AUTO_LOGIN` flag ke peeche hai
> (`src/constants/config.ts`), default **OFF**.

---

## Testing

```bash
# TypeScript validation
npx tsc --noEmit

# Webpack production build (verifies no bundler errors)
npx webpack --mode production

# Jest test suite (token storage regression test)
npm test

# Backend tests
cd backend && .venv/bin/python -m pytest tests/ -q

# End-to-end smoke (backend chalte hue)
node scripts/smoke-test.mjs
```

---

## Roadmap

- [x] Backend integration — FastAPI backend, asli shift data, live matching, chat
- [x] Employer flow — shift post, candidates, accept/reject, attendance, fees
- [ ] Android folder generate + asli phone par test, phir Play Store
- [ ] Asli SMS OTP (MSG91 + DLT template)
- [ ] Payment gateway — fee collect karna (abhi sirf ledger hai)
- [ ] Push notifications
- [ ] Profile photo upload
- [ ] Hindi/Marathi UI
- [ ] Privacy policy + account deletion (Play Store ke liye zaroori)

---

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feat/your-feature`)
3. Commit changes (`git commit -m "feat: add your feature"`)
4. Push to the branch (`git push origin feat/your-feature`)
5. Open a pull request

---

## License

MIT — see [LICENSE](LICENSE) for details.

---

<p align="center">
  Built with React Native &bull; Powered by TypeScript
</p>
