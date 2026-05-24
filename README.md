# ShiftMatch 🏢⚡

**Tinder-style shift-finding platform** — connect gig workers with nearby shifts in real time. Built for web (react-native-web) with a premium swipe-first experience.

---

## ✨ Features

### Worker Portal (4 Tabs)
- **Discover** — Swipe through available shifts (⬅️ PASS / ➡️ LIKE / ⬆️ SUPER LIKE)
- **Matches** — View accepted and pending shift matches with match scores
- **Chat** — Real-time messaging with employers
- **Profile** — Manage experience, skills, rate, and documents

### Smart Matching
- **Swipe Cards** — PanResponder-based drag-to-swipe with spring physics
- **Card Stack** — 3-card depth effect with visual indicators (NOPE / LIKE / SUPER)
- **Match Modal** — Bumble-style celebration with auto-dismiss
- **Compatibility Scoring** — Match quality scores based on skills and availability

### Communication
- **Direct Chat** — Full conversation view with read receipts
- **Message History** — Timestamped, scrollable chat with auto-scroll
- **Unread Badges** — Visual indicators for new messages
- **Employer Contact** — Quick access from match cards

### Premium Design System
- **Color Palette** — Professional blue (#2563EB) + green (#059669) — trust + earning signals
- **Typography** — SF Pro inspired scale (display → small)
- **Card Design** — Material 3-inspired (12px radius, subtle shadows, flat surfaces)
- **Animation** — Smooth spring physics, gradient swipe indicators, icon-only tab bar

---

## 🏗️ Architecture

### Tech Stack
| Layer | Technology |
|-------|-----------|
| **Framework** | React Native 0.73.4 |
| **Language** | TypeScript (strict mode) |
| **State** | Zustand (persisted auth, swipe, chat, match stores) |
| **Navigation** | Custom `TabContainer` (useState-driven, per-tab sub-route stacks) |
| **Animations** | React Native Animated API (PanResponder, spring, timing) |
| **Web Target** | react-native-web 0.21 + Webpack 5 |
| **Gradients** | expo-linear-gradient |
| **Haptics** | Custom web-safe haptics stub |
| **Auth** | Phone OTP (Fastify backend) with `__DEV__` bypass |

### Project Structure
```
src/
├── api/              # API client + auth endpoints
├── components/
│   ├── common/       # MatchModal, shared UI
│   ├── layout/       # TabContainer, ScreenShell
│   ├── navigation/   # PremiumTabBar
│   ├── profile/      # ExperienceLevelSelector, RateInput, SkillsManager
│   └── swipe/        # PremiumSwipeCard, PremiumSwipeDeck
├── constants/        # Colors, theme, premium design tokens
├── navigation/       # AppNavigator, AuthNavigator, WorkerNavigator
├── screens/
│   ├── auth/         # Login, OTP, RoleSelection
│   ├── common/       # ChatScreen
│   ├── employer/     # EmployerDashboard, CreateShift
│   ├── shared/       # ShiftDetailScreen
│   └── worker/       # Dashboard, Matches, Profile, Onboarding
├── services/         # Storage, location, websocket
├── store/            # Zustand stores (auth, swipe, match, chat, worker)
├── types/            # Shift, User, API type definitions
├── utils/            # Web-safe haptics
└── web/mocks/        # Web stubs (AsyncStorage, keychain, geolocation, etc.)
```

---

## 🚀 Getting Started

### Prerequisites
- Node.js 18+
- npm 9+

### Install
```bash
npm install
```

### Run (Web)
```bash
npm run web
```
Opens at `http://localhost:8080/` — auto-authenticates in dev mode.

### Run (Mobile)
```bash
npx react-native run-android
# or
npx react-native run-ios
```

### Build
```bash
npm run build:web    # Production web bundle → dist/
npx tsc --noEmit    # TypeScript type check
```

---

## 🧪 Testing

```bash
npm test            # Run Jest tests
npx tsc --noEmit    # TypeScript validation
npx webpack --mode production  # Verify web build
```

---

## 🎨 Design System

### Colors
| Token | Value | Usage |
|-------|-------|-------|
| `primary` | `#2563EB` | Brand blue — trusted, professional |
| `secondary` | `#059669` | Growth green — earning signals |
| `accent` | `#F59E0B` | Amber — sparingly for highlights |
| `background` | `#FFFFFF` | Surface |
| `backgroundTertiary` | `#F1F5F9` | Card backgrounds, badges |

### Typography
| Level | Size | Weight | Usage |
|-------|------|--------|-------|
| `display` | 56px | 800 | Hero text |
| `titleLarge` | 34px | 700 | Section headers |
| `headline` | 20px | 600 | Card titles |
| `body` | 16px | 400 | Body content |
| `caption` | 13px | 500 | Meta info |

### Cards (Material 3-inspired)
- Border radius: 16px (cards), 12px (buttons)
- Shadow: `0 4px 8px rgba(0,0,0,0.1)` (1dp M3 elevation)
- Content: White surface, no gradient overlays
- Flat action buttons with subtle shadow

---

## 🔐 Security

- **Auth Bypass**: `__DEV__` flag auto-authenticates for development — production path untouched
- **API Client**: Token-based auth with refresh flow
- **Keychain**: Secure token storage (native) with web mock
- **Environment**: Config via react-native-config with web stub
- **No Secrets**: No API keys or secrets committed; loaded from env

---

## 🌐 Web Support

React Native Web with full webpack 5 toolchain:
- **Mocks**: AsyncStorage (in-memory Map), keychain, geolocation, image-picker, react-native-screens
- **Icons**: Ionicons TTF font served from `public/fonts/`
- **Animations**: `useNativeDriver: false` on web (JS fallback) via `USE_NATIVE_DRIVER` constant
- **Shadows**: `boxShadow` CSS property on web via `createShadow()` helper
- **Dev Server**: Webpack Dev Server with HMR on port 8080

---

## 📊 State Stores (Zustand)

| Store | Key State | Persistence |
|-------|-----------|-------------|
| `authStore` | user, isAuthenticated | AsyncStorage |
| `swipeStore` | shifts, currentIndex | In-memory |
| `matchStore` | matches, isLoading | In-memory |
| `chatStore` | chatRooms, messages | In-memory |

---

## 🗺️ Roadmap

- [ ] **Backend Integration** — Connect Fastify API for real shift data
- [ ] **Push Notifications** — Expo Notifications for new matches/messages
- [ ] **Image Upload** — Profile pictures, shift photos
- [ ] **Location Services** — GPS-based distance calculation
- [ ] **Employer Portal** — Post shifts, review applicants
- [ ] **Payments** — In-app payment processing
- [ ] **Multi-language** — i18n support (Spanish, Hindi)
- [ ] **Accessibility** — Screen reader support, WCAG compliance

---

## 📄 License

MIT — see [LICENSE](LICENSE) for details.

---

<p align="center">Built with React Native • Powered by TypeScript</p>
