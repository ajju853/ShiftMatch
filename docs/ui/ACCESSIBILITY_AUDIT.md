# ShiftMatch — Accessibility Audit (WCAG 2.2 AA target)

> **Method: code-read audit 2026-12-26** (`src/screens`, `src/components`,
> `src/navigation`, `src/constants`). **Not device-tested** — no TalkBack/VoiceOver/
> keyboard run was performed; Phase 8 must verify on Android + web with screen reader
> and keyboard before claiming AA. Contrast ratios computed from token hex values
> (WCAG relative-luminance formula).

## 1. Findings (current code)

| # | Severity | Finding | Evidence |
|---|---|---|---|
| A1 | Critical | Zero accessibility props in entire UI: no `accessibilityLabel/Role/State`, no `aria-*` | grep `accessibility\|aria-` in `src/` → only theme constants |
| A2 | Critical | Icon/glyph-only controls unlabelled: tab glyphs ◉♡✉⊙▦₹, bell 🔔, 📍🕐 in cards | `WorkerNavigator/EmployerNavigator`, `PremiumWorkerDashboard`, `PremiumSwipeCard` |
| A3 | Critical | Swipe is gesture-led; verify Like/Pass/Super buttons exist and are labelled in deck (action text present in styles; confirm operability) | `PremiumSwipeDeck` PanResponder |
| A4 | High | Dead bell button (no onPress, no label) | `PremiumWorkerDashboard.tsx` |
| A5 | High | Text contrast failures (see §2): textTertiary, white-on-success/cyan/accent/warning | token hex computation |
| A6 | High | Tiny text: score badge 8px, tab labels 11px, skill chips 11px, captions 10px | grep fontSize distribution |
| A7 | High | Touch targets <44: bell 36×36, chips h32 (theme), tab items padding-based, star rating targets unverified | styles |
| A8 | High | Inputs placeholder-only labels (login, create shift, profile, chat) | `placeholder=` without label components |
| A9 | Medium | Errors via `Alert.alert` only — not inline, not associated with fields, SR focus unmanaged | all form screens |
| A10 | Medium | Color-only status: score badge green/amber/red, LIKE/NOPE indicators | `WorkerMatches` scoreHigh/Mid/Low |
| A11 | Medium | No focus management: modal open/close, screen transitions, web focus ring undefined | `MatchModal`, `TabContainer` custom nav |
| A12 | Medium | Custom TabContainer: no tab semantics/selected state for SR; sub-route back behaviour custom | `TabContainer.tsx` |
| A13 | Medium | Reduced motion not respected; deck springs + skeleton pulse always on | theme `prefersReducedMotion: false` static |
| A14 | Medium | Images: photo rendering/fallback + alt text unverified (card image is empty View today) | `PremiumSwipeCard.cardImage` |
| A15 | Low | `allowFontScaling` not disabled anywhere (good); fixed heights risk at 200% scaling — untested | grep |

## 2. Contrast (computed)

| Pair | Ratio | AA normal (4.5) | AA large (3.0) | Verdict / fix |
|---|---|---|---|---|
| textPrimary #0F172A / white | 17.85 | ✓ | ✓ | Body default |
| textSecondary #475569 / white | 7.58 | ✓ | ✓ | Secondary text OK |
| textTertiary #94A3B8 / white | 2.56 | ✗ | ✗ | Decorative only; use neutral600 for real text |
| textTertiary / neutral100 (tab inactive) | 2.34 | ✗ | ✗ | Tab labels → neutral600; icon may stay lighter if label passes |
| White / primary600 #4F46E5 | 6.29 | ✓ | ✓ | Primary button OK |
| White / premium #2563EB | 5.17 | ✓ | ✓ | (being removed, G13) |
| White / secondary cyan500 #06B6D4 | 2.43 | ✗ | ✗ | Never white text on cyan500; use cyan700+ or dark text |
| White / success500 #10B981 | 2.54 | ✗ | ✗ | Filled success → success700 #047857 |
| White / success600 #059669 | 3.77 | ✗ | ✓ | Large/bold only |
| White / error500 #EF4444 | 3.76 | ✗ | ✓ | Destructive button → error600 |
| White / error600 #DC2626 | 4.83 | ✓ | ✓ | Destructive OK |
| Accent500 #F59E0B / white (stars/text) | 2.15 | ✗ | ✗ | Stars need label + filled/empty shape difference |
| Neutral900 / accent500 | 8.31 | ✓ | ✓ | Standby badge dark-on-amber OK |
| Chip primary600 / primary50 | 5.62 | ✓ | ✓ | OK |
| Warning500 / white | 2.80 | ✗ | ✗ | Warning text → warning700; bg tint + dark text |
| Dark: textSecondary300 / neutral900 | 12.02 | ✓ | ✓ | Dark body OK |
| Dark: textTertiary500 / neutral900 | 3.75 | ✗ | ✓ | Dark tertiary large only |
| Border200 / white | 1.23 | n/a | n/a | Non-text: input borders need 3:1 vs bg for identification — darken input border to neutral400 |

## 3. Phase 8 requirements (WCAG 2.2 AA)

1. **Labels/roles/state** on every interactive element; tabs `tab` role + selected;
   buttons `button`; toggles `switch` + checked; deck actions labelled
   "Like shift / Pass / Super-like". Decorative glyphs/emoji hidden from SR.
2. **Keyboard (web):** full operability, visible focus (2px primary500 offset),
   skip-to-content, Esc closes dialogs, focus trap in modals, focus returns to trigger.
3. **Screen reader:** headings hierarchy, list semantics, live regions for toast/
   match/OTP errors, chat new-message announcement (polite, throttled), form errors
   associated (`aria-describedby` / RN accessibilityHint + focus first error).
4. **Touch:** ≥44×44 targets (48 primary), spacing ≥8 between destructive and
   adjacent actions; chips hit-area padded to 44.
5. **Text:** ≥12px minimum UI text (badges), body ≥14; 200% scaling pass on
   SCR-001/005/008/012/016; no truncation of essential info (ellipsis + detail view).
6. **Contrast:** §2 fixes as token changes (`textTertiary` usage audit, filled
   success/error shades, input border). Recompute after change; gate in CI script.
7. **Motion:** reduced-motion honoured (deck button-only mode, no pulse/spring).
8. **Forms:** visible labels, autocomplete hints (tel, one-time-code), error summary
   + inline, OTP paste + SR announcement per box position.
9. **Status:** never color alone — dot + text label everywhere (match/shift/invoice).
10. **Android:** TalkBack pass on core journeys; notification permission copy;
    font-scale + display-size settings respected.

## 4. Test protocol (record results, don't claim untested)

Manual: TalkBack (Android) worker + employer happy paths; keyboard-only web admin
table + dialog; 200% zoom web; contrast script over tokens. Automated: eslint
jsx-a11y (web), axe on RN-web build (Planned tooling), Jest a11y label assertions for
shared components. Exit criteria in `UI_ACCEPTANCE_TESTS.md` §8.
