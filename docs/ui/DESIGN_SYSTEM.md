# ShiftMatch — Design System

> Single source of truth for Phase 8. Tokens from `src/constants/theme.ts` (667 lines),
> `premium.ts` (61), `colors.ts` (64, legacy re-export of theme palette).

## 1. G13 resolution — theme.ts wins

**Decision: `theme.ts` is the design system. `premium.ts` is deleted in Phase 8;
`colors.ts` (already a theme re-export) is migrated to direct theme imports and deleted.**

Reasoning: (1) Completeness — theme has palette scales 50–950, semantic tokens, dark
overrides, spacing, typography presets, radius, shadows 0–5, zIndex, animation,
layout, breakpoints, accessibility constants; premium has ~25 colors + 7 type styles +
two platform helpers. (2) Semantic layer — components referencing `colors.textSecondary`
survive rethemes; `PREMIUM_COLORS` is raw palette. (3) colors.ts already declares
theme the source ("NEW CODE: import from './theme'"). (4) Premium's only unique assets
are salvageable into theme: `createShadow`/`USE_NATIVE_DRIVER` platform helpers (move to
`src/utils/platform.ts` — they are utilities, not tokens) and its blue/green pairing
(reject: indigo primary #4F46E5 + emerald success already in theme; two brand blues
#2563EB vs #4F46E5 on adjacent screens is the current visible inconsistency —
swipe/tab/match use premium, auth/profile/employer use COLORS).

Migration map (premium → theme): primary #2563EB→`colors.primary` #4F46E5;
secondary #059669→`palette.success[600]`; accent #F59E0B→`colors.accent`;
background #FFFFFF→`colors.surface` (screen bg `colors.background` #F8FAFC);
backgroundSecondary→`surfaceAlt`; textPrimary/Secondary/Tertiary→same-named theme
tokens (identical hex); TYPOGRAPHY display/title/headline/body/caption→theme presets
h1/h3/h5/body/caption (sizes differ slightly — accept theme scale, fix layouts).
Files to migrate: `PremiumSwipeCard/Deck`, `MatchModal`, `TabContainer`,
`PremiumWorkerDashboard` (rename `WorkerDiscoverScreen`; drop "Premium" naming).
Rule after migration: no hardcoded hex/fontSize in screens/components (lint rule or
grep gate in CI); tokens only. Current hardcoded hex is already rare (~22 occurrences,
mostly #FFFFFF) — cheap to finish.

## 2. Color

Palette (theme): primary indigo (600 #4F46E5), secondary cyan (500 #06B6D4), accent
amber (500 #F59E0B), success emerald (500 #10B981 / 600 #059669), warning orange
(500 #F97316), error red (500 #EF4444 / 600 #DC2626), neutral slate 50–950.
Semantic tokens are the API: `background, surface, surfaceAlt, textPrimary/Secondary/
Tertiary, textInverse, primary, success/warning/error + Light/Background variants,
border/borderFocus/borderError, chipBackground/Text, inputBackground/Border,
disabledBackground/Text, skeleton`. Dark overrides defined (`colors.dark`) but no
theme hook usage verified — Phase 8: either wire dark mode fully or explicitly defer;
half-dark is worse than light-only. Contrast rules + failures: `ACCESSIBILITY_AUDIT.md`
(headline: textTertiary #94A3B8 on white = 2.56:1 — decorative/large only, never body;
white on success500/cyan500 fails — use 600/700 shades for filled buttons with text).

Status colors (match/shift/invoice/dispute) — one mapping everywhere, always paired
with text label (never color alone): pending=warning, matched/confirmed=primary,
standby=accent (dark text), attended/paid/resolved=success600, rejected/cancelled/
no_show/failed=error600, expired/withdrawn=neutral600, open=success600,
hidden=neutral600, refund_*=warning→success progression.

## 3. Typography

System font (Roboto Android / system web) — no custom font download (zero-budget,
performance, Devanagari fallback). Scale: xs10 sm12 base14 md16 lg18 xl20 2xl24 3xl28
4xl32. Presets: h1 32/700, h2 28/700, h3 24/700, h4 20/600, h5 18/600, subtitle 16/500,
body 14/400 lh1.5, bodySmall 12, caption 12, label 12/500, button 14/600.
Rules: body text ≥14 for primary content; 10–11px only for badges/tab labels (current
code has fontSize 8 score badge + 10/11 in places — raise to ≥11, badge ≥12);
money/pay always semibold + `en-IN` grouping; dates `Sat, 28 Dec` + `10:00–18:00 IST`
formatted from parts (no UTC conversion); support 200% text scaling (no fixed-height
text containers, `allowFontScaling` default true, never false).

## 4. Spacing, grid, radius, shadow, icons

Spacing 4px base (0,2,4,6,8,12,16,20,24,28,32,40,48,56,64,80,96). Screen padding 16,
card padding 16, card gap 12, section gap 16. Radius: sm4 md8 lg12 (cards/buttons/
inputs) xl16 (sheets/modals) full (chips/avatars). Shadows 0–5 (card=1, raised=2,
modal=5; web `boxShadow` via platform helper). Icons: replace unicode glyphs
(◉♡✉⊙▦₹🔔📍🕐) with one icon set — `react-native-vector-icons` already a dependency
(10.0.3); pick MaterialCommunityIcons subset, sizes 16/20/24, always paired with text
label in nav/actions, `accessibilityLabel` when icon-only. Emoji only in user content,
never as UI iconography (screen-reader + rendering inconsistency).

## 5. Components (build/standardise in Phase 8)

| Component | Spec |
|---|---|
| Button | Primary (indigo600, white text, h48, radius12), Secondary (surface, border, primary text), Destructive (error600), Ghost/Text; states default/pressed/disabled/loading(spinner+disabled); min target 48×48 |
| Input | h48, label above (never placeholder-only), helper/error text below, focus border primary600 2px, error border+icon+text; phone/OTP/money/date variants; web: real `<input>` semantics via RN-web |
| Card | surface, radius12, shadow1, padding16; shift/candidate/match/fee variants share header/body/footer slots |
| Chip/Filter | h32→**40 target** (32 fails touch guidance; padding to 44 hit area), selected=primary50 bg + primary600 text + check icon |
| Badge | Status pill (dot+label), match-% badge, verified badge (icon+text), unread count (cap 99+) |
| Avatar | 32/48/64, photo or initials fallback (deterministic bg), never broken-image icon |
| Dialog/Modal | Confirm (destructive pattern Master §8), Match modal, bottom sheet (mobile) / centred dialog (web ≥768); focus trap + Esc (web), labelled |
| Dropdown/Select | Category/language/status filters; native select semantics on web; searchable only if >12 options |
| Toast/Snackbar | Success/info, auto-dismiss 4s, action optional (Undo where reversible); errors are inline/banner, not toast-only |
| Tabs/Segments | Bottom tab bar (icon+label, badge support), segment control for match/shift status |
| Table (admin web) | Sticky header, row h≥48, sortable only server-side, pagination footer (page size 25, total), empty/error rows, horizontal scroll <1024 with pinned first column |
| Charts (admin) | KPI cards first; bar/line only from real metrics endpoints — no chart without data source; data table alternative for SR |
| Empty/Error/Loading | Shared `EmptyState`, `ErrorState` (retry), `Skeleton` components (Planned in frontend docs — build once, use everywhere) |
| Header/Nav | Mobile: title + bell; Web: top bar / admin sidebar (IA §9) |
| Rating stars | 5 stars, ≥44 targets, label "3 of 5 stars", comment optional |
| Swipe deck | Card + Like/Pass/Super buttons (gesture optional enhancement), indicators labelled, reduced-motion variant |

## 6. Motion

Durations instant100/fast150/normal250/slow400; standard easing. Swipe spring,
modal fade/scale, skeleton pulse. Respect reduced motion (web
`prefers-reduced-motion`, Android animator scale): disable deck physics + pulses,
keep opacity fades ≤150ms. No auto-playing animation conveying required info.

## 7. Content design

Hinglish worker/employer, English admin (Master §3.8). Buttons = verb ("Shift post
karo", "Accept karo", "Attendance lagao"); errors = what + how to fix; empty = why +
next action; money = ₹ + en-IN; time = 12h with am/pm for workers? Current UI uses
24h `10:00–18:00` — keep 24h consistently + IST label (shift-work convention), revisit
with user testing. All strings in one module for future Hindi/Marathi.
