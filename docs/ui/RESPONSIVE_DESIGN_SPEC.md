# ShiftMatch — Responsive Design Specification

> One RN + react-native-web codebase. Breakpoints from `theme.ts`:
> phone 0 · phoneWide 375 · tablet 768 · desktop 1024. Layout changes only — same
> screens, same data, same permissions at every width. Current code: `Dimensions.get`
> snapshots in swipe/match components (no resize handling), bottom tabs at all widths,
> no `useWindowDimensions` — Phase 8 fixes all three.

## 1. Breakpoint behaviour

| Range | Shell | Content | Lists | Admin |
|---|---|---|---|---|
| 320–767 phone | Bottom tabs (4), header bell | Full width, padding 16 | 1 column cards; deck full-width | Bottom nav + card lists (tables → cards) |
| 768–1023 tablet | Bottom tabs or slim top bar | Max-width 720 centred | 2-col grid where cards allow (matches, shifts) | Sidebar collapsed (icons) + tables w/ h-scroll |
| ≥1024 desktop | Top bar (W/E), sidebar (admin) | Max-width 960 (W/E), 1280 admin; deck column 480 + detail panel | 2–3 col grid; chat two-pane | Sidebar 240 + tables, filters inline |

## 2. Rules

1. Use `useWindowDimensions` (reactive) — never module-level `Dimensions.get` snapshot;
   rotation/resize must not lose tab, scroll, form, or deck state.
2. Touch targets ≥44×44 (48 preferred) at every width — desktop density never shrinks
   targets below 40 for admin table row actions (mouse) with keyboard alternative.
3. Text scales to 200% without clipping/overlap; cards grow vertically; tab labels
   may wrap to 2 lines, never truncate to icon-only.
4. Images: avatar fixed sizes; shift card has no photo today (gradient/placeholder
   block `cardImage`) — if employer photos added, aspect-ratio box + fallback, no CLS.
5. Forms: 1 column <1024, 2-column field groups ≥1024; sticky submit bar on mobile
   (above tab bar / keyboard), inline actions on desktop.
6. Keyboard (web): logical tab order = visual order; visible focus ring
   (primary500 2px); Esc closes dialogs/sheets; Enter submits forms/chat; arrow keys
   in deck optional enhancement, buttons are the baseline.
7. Safe areas: notch/gesture bar insets (SafeAreaProvider present); tab bar bottom
   padding from insets, not hardcoded 20 (`TabContainer` today).
8. Android sizes to verify: 320×568 (small), 360×640, 412×915, tablet 800×1280;
   web: 360, 768, 1024, 1440 widths. Landscape phone: deck card height caps,
   actions remain visible.

## 3. Per-surface layout notes

- **Discover:** card width min(100%-32, 480); action bar fixed below card; ≥1024
  right panel = SCR-006 detail of top card.
- **Matches/Candidates:** card grid; candidate actions (Accept/Reject) never overflow
  at 320px — stack buttons full-width <375.
- **Chat:** thread max-width 720; bubbles ≤78% (present); composer sticky above
  keyboard (`KeyboardAvoidingView` present — verify Android `windowSoftInputMode`
  when android/ generated).
- **Admin tables:** columns priority-hide <1024 (e.g. users: name, role, status,
  actions pinned; phone/created hide first — also a privacy bonus), card transform
  <768.
- **Modals:** bottom sheet <768, centred dialog ≥768 max-width 520.
- **OTP:** 6 boxes shrink to fit 320px (box ≥44 target via hitSlop if visual smaller).

## 4. Wireframes (ascii)

```
PHONE WORKER                DESKTOP WORKER              ADMIN DESKTOP
┌──────────────┐            ┌────────────────────────┐  ┌────┬──────────────────┐
│ ShiftMatch 🔔│            │ ShiftMatch  Discover   │  │Side│ KPI KPI KPI KPI  │
│ [filters]    │            │  Matches Chat Profile🔔│  │bar │ Queue: disputes  │
│ ┌──────────┐ │            ├──────────┬─────────────┤  │    │ ┌──────────────┐ │
│ │ 92% match│ │            │  deck    │ shift       │  │    │ │ table 25/pg  │ │
│ │ ₹1,500   │ │            │  card    │ detail      │  │    │ └──────────────┘ │
│ └──────────┘ │            │ [Pass][♥]│             │  └────┴──────────────────┘
│ [Pass][Like] │            └──────────┴─────────────┘
│ Discover Mat…│
└──────────────┘
```
