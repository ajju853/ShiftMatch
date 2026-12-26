# ShiftMatch — Component Library (Phase 8)

Single token source: `src/constants/theme.ts`. `premium.ts`/`colors.ts`
deleted. All components: accessibilityLabel/role, ≥44px targets, status
never colour-alone, reduced-motion aware where animated.

## Tokens
Deep navy (sidebar/hero) + vivid blue primary #2563EB (white text 5.17:1),
white surfaces, #EDF2F9 background, status tones (fg/bg/dot AA pairs),
typography scale, spacing, radius, shadows, motion, breakpoints
(phone <768, tablet, desktop ≥1024, wide ≥1280), content widths
(worker 640 / employer 1120 / admin 1200 / auth 440 / form 720).

## UI components (`src/components/ui/`)
- **Button / IconButton** — primary/secondary/destructive/ghost/success,
  hover/focus-ring/pressed/disabled/loading (spinner + press guard),
  48/44px, badge count on icon button.
- **TextField / SearchInput / DateField / TimeField** — label + helper +
  error (icon+text), web real date/time inputs, native validated text.
- **Badge / StatusBadge / MatchScoreBadge / VerifiedBadge / Avatar** —
  dot+text status, initials fallback, broken-image fallback.
- **Select** (modal radio list) / **Chip** (check when selected) /
  **SegmentedControl** (counts, scrollable).
- **Dialog** (sheet on phone, centred desktop) / **ConfirmDialog** /
  **CancelReasonDialog** (11 reason codes, other requires note).
- **Feedback** — Skeleton, CardSkeletonList, LoadingState, EmptyState
  (action), ErrorState (kind-aware copy + code + retry), Banner,
  ProgressBar, ToastProvider/useToast.
- **DataTable** (desktop table / phone stacked cards) + **Pagination**.
- **Screen / PageHeader / SectionHeader / Card** — max-width columns,
  pull-refresh.
- **RatingStars** — 44px targets, radio labels.
- **Brand** — LogoMark (code-drawn S), BrandLockup, ProgressRing.
- **Charts** — KpiCard (no fake trends), BarChart (real data, SR label).

## Domain components
- `components/domain/cards.tsx` — ShiftCard, CandidateCard (public profile
  only by type), MatchCard (hint + unread). Footer actions sit outside the
  pressable (no nested buttons).
- `components/domain/ProfileForm.tsx` — role-scoped fields, SkillsPicker,
  language options.
- `components/domain/MatchActions.tsx` — reconfirm, phone, chat, contest,
  cancel-with-reason, rating.
- `components/swipe/SwipeCard.tsx` — preserved PanResponder animation,
  rethemed, responsive, reduced-motion threshold mode.

## Shell
`navigation/AppShell.tsx` — ≥1024 dark navy sidebar (all destinations,
bell with unread badge, user footer), <1024 top bar + bottom tabs +
More sheet; detail stack push/pop; offline banner; unread refresh 60s.
Role routing is pure + unit-tested (`roleRouting.ts`): bootstrapping /
auth / worker / employer / admin / suspended.
