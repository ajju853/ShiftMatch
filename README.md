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

```bash
# Install dependencies
npm install

# Start web dev server (port 8080)
npm run web

# Start on mobile
npx react-native run-android  # Android
npx react-native run-ios      # iOS

# Type check
npx tsc --noEmit

# Production build
npx webpack --mode production
```

> **Dev mode**: The app auto-authenticates when `__DEV__` is `true` — no phone or OTP required during development.

---

## Features

### For Workers

| Feature | Description |
|---------|-------------|
| **Discover** | Swipe through available shifts — right to like, left to pass, up to super-like |
| **Swipe Cards** | Drag-to-swipe with spring physics, rotation, and visual LIKE/NOPE/SUPER indicators |
| **Card Stack** | 3-card depth effect for tactile browsing |
| **Matches** | View accepted and pending matches with employer score and expiry countdown |
| **Chat** | Real-time messaging with read receipts, timestamps, and read/unread indicators |
| **Profile** | Manage skills, experience level, hourly rate, and identity documents |

### Platform

| Feature | Description |
|---------|-------------|
| **Match Modal** | Bumble-style celebration overlay with auto-dismiss on tap |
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
| **State Management** | [Zustand](https://github.com/pmndrs/zustand) with `persist` middleware |
| **Navigation** | Custom `TabContainer` with per-tab sub-route stacks |
| **Animations** | React Native `Animated` API — `PanResponder`, spring, timing |
| **Web Renderer** | [react-native-web](https://necolas.github.io/react-native-web/) 0.21 |
| **Bundler** | Webpack 5 with Babel, HMR, `DefinePlugin` |
| **Gradients** | `expo-linear-gradient` (native + web CSS) |
| **Auth** | Phone OTP via Fastify backend; `__DEV__` bypass for development |

---

## Project Structure

```
src/
├── api/               # HTTP client + auth endpoints
├── components/
│   ├── common/        # MatchModal, shared UI primitives
│   ├── layout/        # TabContainer, ScreenShell
│   ├── navigation/    # PremiumTabBar
│   ├── profile/       # SkillsManager, RateInput, ExperienceLevelSelector
│   └── swipe/         # PremiumSwipeCard, PremiumSwipeDeck
├── constants/         # Colors, typography, design tokens
├── navigation/        # AppNavigator, AuthNavigator, WorkerNavigator
├── screens/
│   ├── auth/          # Login, OTP verification, role selection
│   ├── common/        # Cross-role screens (Chat)
│   ├── employer/      # Employer dashboard, shift creation
│   ├── shared/        # ShiftDetailScreen
│   └── worker/        # Dashboard, matches, profile, onboarding
├── services/          # Secure storage, geolocation, websocket
├── store/             # Zustand stores (auth, swipe, match, chat, worker)
├── types/             # Shift, User, API type definitions
├── utils/             # Web-safe haptics stubs
└── web/
    └── mocks/         # AsyncStorage, keychain, geolocation, etc.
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
| `authStore` | User, auth status, role | AsyncStorage |
| `swipeStore` | Shifts array, current index | In-memory |
| `matchStore` | Matches, accept/decline | In-memory |
| `chatStore` | Chat rooms, messages | In-memory |

### Web Support

The app runs fully on web via `react-native-web`. Platform-specific handling:

| Concern | Web Strategy |
|---------|-------------|
| Animations | `USE_NATIVE_DRIVER` constant — `false` on web, JS driver fallback |
| Shadows | `createShadow()` helper — outputs `boxShadow` CSS on web |
| Storage | In-memory `Map` mock of AsyncStorage |
| Keychain | No-op mock returning `null` |
| Geolocation | Wraps browser `navigator.geolocation` |
| Image picker | Falls back to file input via mock |

### Auth Flow

```
App launch
  → Check __DEV__
    → true:  bypass login, inject DEV_USER (mock worker)
    → false: show LoginScreen → phone OTP → AuthNavigator
  → Role check
    → WORKER: TabContainer with 4 tabs
    → EMPLOYER: EmployerDashboard
```

---

## Testing

```bash
# TypeScript validation
npx tsc --noEmit

# Webpack production build (verifies no bundler errors)
npx webpack --mode production

# Jest test suite
npm test
```

---

## Roadmap

- [ ] Fastify backend integration — real shift data, live matching
- [ ] Push notifications via Expo Notifications
- [ ] Profile image upload and employer galleries
- [ ] GPS-based distance sorting and map view
- [ ] Employer portal — post shifts, review candidates, manage team
- [ ] In-app payment processing and payout history
- [ ] Multi-language support (Spanish, Hindi)
- [ ] WCAG 2.1 AA accessibility compliance
- [ ] End-to-end encrypted chat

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
