# ShiftMatch — UI/UX Design System

Two token sources exist today — this is a known inconsistency to resolve, not a feature:
`src/constants/theme.ts` (full V3 token system) and `src/constants/premium.ts`
(palette actually used by premium screens/cards). `src/constants/colors.ts` is a legacy
re-export of theme palette. Decide one source before Android launch; new code should
import theme tokens.

## Palette A — premium.ts (screens/cards)
Primary #2563EB (blue, trust), primaryDark #1D4ED8, primaryLight #60A5FA;
secondary #059669 (green, earning), accent/warning #F59E0B (amber);
success #10B981; background #FFFFFF / #F8FAFC / #F1F5F9;
text #0F172A / #475569 / #94A3B8; overlays and shadow rgba steps.
Typography: display 56/64 w800, titleLarge 34/40 w700, title 28/34, headline 20/28
w600, body 16/24, caption 13/18 w500, small 11/14. `createShadow()` emits boxShadow on
web, native shadow/elevation elsewhere; `USE_NATIVE_DRIVER = Platform.OS !== 'web'`.

## Palette B — theme.ts (token system)
Tailwind-style 50–950 scales: primary indigo (600 #4F46E5), secondary cyan (500
#06B6D4), accent amber #F59E0B, success emerald #10B981, warning orange #F97316,
error red #EF4444, neutral slate. Semantic tokens (background, surface, textPrimary…),
dark-mode overrides, spacing scale (4px base), typography presets h1 32 → captionTiny
10, radius scale (card 12, xl 16, full pill), shadows 0–5, z-index scale, animation
durations 100–600 ms + easings, layout (16px screen padding, 480 max content width,
48px buttons/inputs, 32px chips), breakpoints 375/768/1024, accessibility constants
(44px min touch target, WCAG AA contrast targets 4.5/3.0). System font (Roboto/SF);
no custom font loaded.

## Components (Implemented)
PremiumSwipeCard / PremiumSwipeDeck (3-card stack, drag + spring, LIKE/NOPE/SUPER
indicators), MatchModal, TabContainer (per-tab sub-route stacks, icon+label tab bar),
SkillsManager. Flat circular action buttons (red/blue/green) per README card spec;
card radius 16, white surface.

## UX principles (from research)
- Card must show before swipe: pay (₹/shift), date, start–end, area/venue, category,
  language, slots left. No hidden pay.
- "No fee ever for workers" messaging in English/Hindi/Marathi (FR-031 Planned);
  report anyone asking for money.
- State language, not jargon: Pending → Accepted → Confirmed → Attended; Standby with
  position number; explain swipe ≠ booking in onboarding copy.
- Employer candidate row: score, super-like badge, rating, show-up rate, skills,
  languages, area. Phone hidden until match (intent; gap G1).
- Errors in plain language with next action; OTP screen shows dev OTP only in __DEV__.

## Gaps
No dark-mode wiring verified in screens; icon set is text glyphs in tab bar
(◉ ♡ ✉ ⊙ ▦ ₹) despite vector-icons dependency; accessibility labels/contrast not yet
audited; Hindi/Marathi strings not present; admin dashboard design In progress
(reuse theme tokens, dense tables, no swipe patterns).
