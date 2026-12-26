// =============================================================================
// ShiftMatch V3 — Design System Tokens
// =============================================================================
// Architecture: Single source of truth for every visual property.
// All components MUST import from this file — no hardcoded values anywhere.
// =============================================================================

import { TextStyle } from 'react-native';

// ---------------------------------------------------------------------------
// 1. COLOR PALETTE
// ---------------------------------------------------------------------------
// Each semantic color gets a 50–950 scale (Tailwind-inspired).
// Base (500) matches the original COLORS values for backward compatibility.
// ---------------------------------------------------------------------------

export const palette = {
  // --- Primary: Indigo -----------------------------------------------------
  // Violet premium identity (Ajju reference board): white on 600 #7C3AED = 5.9:1; 400 for text on dark.
  primary: {
    50: '#221A4D',
    100: '#2E2370',
    200: '#4C1D95',
    300: '#C4B5FD',
    400: '#A78BFA',
    500: '#8B5CF6',
    600: '#7C3AED',
    700: '#6D28D9',
    800: '#5B21B6',
    900: '#4C1D95',
    950: '#2E1065',
  },
  // Deep navy brand surface (sidebar, auth hero, earnings header).
  navy: {
    700: '#1B1440',
    800: '#120D33',
    900: '#0B0824',
    950: '#060418',
  },

  // --- Secondary: Cyan -----------------------------------------------------
  secondary: {
    50: '#083344',
    100: '#164E63',
    200: '#155E75',
    300: '#67E8F9',
    400: '#22D3EE',
    500: '#06B6D4', // Original secondary base
    600: '#0891B2',
    700: '#0E7490',
    800: '#155E75',
    900: '#164E63',
    950: '#083344',
  },

  // --- Accent: Amber -------------------------------------------------------
  accent: {
    50: '#3A2A05',
    100: '#713F12',
    200: '#FDE68A',
    300: '#FCD34D',
    400: '#FBBF24',
    500: '#F59E0B', // Original accent base
    600: '#D97706',
    700: '#B45309',
    800: '#92400E',
    900: '#78350F',
    950: '#451A03',
  },

  // --- Success: Emerald ----------------------------------------------------
  success: {
    50: '#052E22',
    100: '#064E3B',
    200: '#065F46',
    300: '#6EE7B7',
    400: '#34D399',
    500: '#10B981', // Original success base
    600: '#059669',
    700: '#047857',
    800: '#065F46',
    900: '#064E3B',
    950: '#022C22',
  },

  // --- Warning: Orange -----------------------------------------------------
  // Differentiated from accent (amber) for semantic distinction
  warning: {
    50: '#3A2A05',
    100: '#713F12',
    200: '#FDE68A',
    300: '#FCD34D',
    400: '#FBBF24',
    500: '#F59E0B',
    600: '#D97706',
    700: '#B45309',
    800: '#92400E',
    900: '#78350F',
    950: '#451A03',
  },

  // --- Error: Red ----------------------------------------------------------
  error: {
    50: '#3D0A14',
    100: '#881337',
    200: '#FECACA',
    300: '#FCA5A5',
    400: '#F87171',
    500: '#EF4444', // Original error base
    600: '#DC2626',
    700: '#B91C1C',
    800: '#991B1B',
    900: '#7F1D1D',
    950: '#450A0A',
  },

  // --- Neutral: Slate (grays) ----------------------------------------------
  neutral: {
    50: '#0D1430',
    100: '#16204A',
    200: '#26315E',
    300: '#3A4778',
    400: '#7C89B8',
    500: '#9AA7CC',
    600: '#B6C0DC',
    700: '#D3DAEE',
    800: '#E6EBF7',
    900: '#F4F6FC',
    950: '#FFFFFF',
  },
} as const;

// ---------------------------------------------------------------------------
// 2. SEMANTIC COLOR TOKENS
// ---------------------------------------------------------------------------
// These are the "what it's used for" layer. Components reference these,
// not the palette directly, so a single swap here rethemes the whole app.
// ---------------------------------------------------------------------------

export const colors = {
  // -- Surfaces -----------------------------------------------------------
  background: '#070B21', // deep navy-violet premium identity (Ajju reference direction)
  surface: '#111936',
  surfaceAlt: '#1A2350',
  surfaceElevated: '#18204A',
  overlay: 'rgba(3, 5, 20, 0.72)',
  sidebarBackground: palette.navy[950],
  sidebarSurface: palette.navy[800],
  sidebarText: '#B9C2E4',
  sidebarTextActive: '#FFFFFF',
  sidebarBorder: 'rgba(255,255,255,0.10)',

  // -- Text ---------------------------------------------------------------
  textPrimary: '#F5F7FF',
  textSecondary: '#B9C2E4',
  // neutral[500] (#64748B, 4.76:1 on white) — neutral[400] failed WCAG AA
  // for body/meta text (2.56:1) in the Phase 8 audit.
  textTertiary: '#93A0C4',
  textInverse: '#FFFFFF',
  textOnPrimary: '#FFFFFF',
  textOnSecondary: '#FFFFFF',
  textOnAccent: palette.neutral[900],
  textLink: palette.primary[600],

  // -- Brand --------------------------------------------------------------
  primary: palette.primary[400], // light violet for text/icons on dark (AA)
  primaryLight: palette.primary[300],
  primaryDark: palette.primary[600],
  secondary: palette.secondary[500],
  secondaryLight: palette.secondary[300],
  accent: palette.accent[500],
  accentLight: palette.accent[200],

  // -- Feedback -----------------------------------------------------------
  // Filled surfaces with white text use the 600/700 shades (500 fails AA).
  success: palette.success[400],
  successDark: palette.success[300], // light green text on dark
  successLight: palette.success[200],
  successBackground: palette.success[50],
  warning: palette.warning[400],
  warningDark: palette.warning[300],
  warningLight: palette.warning[200],
  warningBackground: palette.warning[50],
  error: palette.error[400],
  errorDark: palette.error[300],
  errorLight: palette.error[200],
  errorBackground: palette.error[50],

  // -- Borders ------------------------------------------------------------
  border: '#26315E',
  borderLight: '#1C2650',
  borderFocus: palette.primary[500],
  borderError: palette.error[600],
  borderSuccess: palette.success[600],

  // -- Interactive States --------------------------------------------------
  pressed: '#232C55',
  disabledBackground: '#232C55',
  disabledText: '#8B97BC',
  skeleton: '#1E2952',
  skeletonHighlight: '#2A3768',

  // -- Component-specific --------------------------------------------------
  star: palette.accent[500],
  starEmpty: palette.neutral[200],
  chipBackground: palette.primary[50],
  chipText: palette.primary[300],
  skillSelected: palette.primary[600],
  skillUnselected: '#1A2350',
  skillTextSelected: '#FFFFFF',
  skillTextUnselected: '#B9C2E4',
  sliderTrack: '#26315E',
  sliderActive: palette.primary[600],
  stepActive: palette.primary[600],
  stepCompleted: palette.success[600],
  stepInactive: '#26315E',
  inputBackground: '#0D1430',
  inputBorder: '#2A3565',
  inputFocusBorder: palette.primary[400],

  // -- Shadows ------------------------------------------------------------
  cardShadow: 'rgba(0, 0, 0, 0.45)',
  shadowColor: '#000000',

  // -- Maps ---------------------------------------------------------------
  mapPlaceholder: '#1A2350',

  // -- Misc ---------------------------------------------------------------
  logout: palette.error[400],
  editButton: palette.primary[400],

  // -- Dark mode overrides (used by useTheme hook) -------------------------
  dark: {
    background: palette.neutral[950],
    surface: palette.neutral[900],
    surfaceAlt: palette.neutral[800],
    surfaceElevated: palette.neutral[800],
    overlay: 'rgba(0, 0, 0, 0.7)',
    textPrimary: palette.neutral[50],
    textSecondary: palette.neutral[300],
    textTertiary: '#93A0C4',
    border: palette.neutral[700],
    borderLight: palette.neutral[800],
    inputBackground: palette.neutral[800],
    inputBorder: palette.neutral[700],
    chipBackground: 'rgba(79, 70, 229, 0.2)',
    skillUnselected: palette.neutral[800],
    skeleton: palette.neutral[800],
    skeletonHighlight: palette.neutral[700],
    pressed: palette.neutral[700],
    disabledBackground: palette.neutral[800],
    cardShadow: 'rgba(0, 0, 0, 0.3)',
  },
} as const;

// ---------------------------------------------------------------------------
// 3. SPACING SCALE
// ---------------------------------------------------------------------------
// Base unit: 4px. Every spacing value is a multiple of 4 for visual harmony.
// ---------------------------------------------------------------------------

export const spacing = {
  0: 0,
  0.5: 2,
  1: 4,
  1.5: 6,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  7: 28,
  8: 32,
  10: 40,
  12: 48,
  14: 56,
  16: 64,
  20: 80,
  24: 96,
} as const;

// ---------------------------------------------------------------------------
// 4. TYPOGRAPHY SCALE
// ---------------------------------------------------------------------------

export const fontFamily = {
  regular: undefined, // System default (San Francisco on iOS, Roboto on Android)
  medium: undefined,
  semibold: undefined,
  bold: undefined,
  // When custom fonts are added:
  // regular: 'Inter-Regular',
  // medium: 'Inter-Medium',
  // semibold: 'Inter-SemiBold',
  // bold: 'Inter-Bold',
} as const;

export const fontSize = {
  xs: 10,
  sm: 12,
  base: 14,
  md: 16,
  lg: 18,
  xl: 20,
  '2xl': 24,
  '3xl': 28,
  '4xl': 32,
  '5xl': 36,
  '6xl': 40,
} as const;

export const lineHeight = {
  tight: 1.15,
  normal: 1.4,
  relaxed: 1.6,
  body: 1.5,
} as const;

export const letterSpacing = {
  tight: -0.5,
  normal: 0,
  wide: 0.5,
  wider: 1,
} as const;

export const fontWeight = {
  regular: '400' as TextStyle['fontWeight'],
  medium: '500' as TextStyle['fontWeight'],
  semibold: '600' as TextStyle['fontWeight'],
  bold: '700' as TextStyle['fontWeight'],
} as const;

// ---------------------------------------------------------------------------
// 5. TYPOGRAPHY PRESETS (composable text styles)
// ---------------------------------------------------------------------------
// Usage: <Text style={typography.h1}>Title</Text>
// ---------------------------------------------------------------------------

export const typography: Record<string, TextStyle> = {
  display: {
    fontFamily: fontFamily.bold,
    fontSize: 34,
    lineHeight: 38,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  cardTitle: {
    fontFamily: fontFamily.bold,
    fontSize: 26,
    lineHeight: 31,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  h1: {
    fontFamily: fontFamily.bold,
    fontSize: fontSize['4xl'],   // 32
    lineHeight: fontSize['4xl'] * lineHeight.tight,
    fontWeight: fontWeight.bold,
    letterSpacing: letterSpacing.tight,
  },
  h2: {
    fontFamily: fontFamily.bold,
    fontSize: fontSize['3xl'],   // 28
    lineHeight: fontSize['3xl'] * lineHeight.tight,
    fontWeight: fontWeight.bold,
    letterSpacing: letterSpacing.tight,
  },
  h3: {
    fontFamily: fontFamily.bold,
    fontSize: fontSize['2xl'],   // 24
    lineHeight: fontSize['2xl'] * lineHeight.tight,
    fontWeight: fontWeight.bold,
    letterSpacing: letterSpacing.normal,
  },
  h4: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSize.xl,       // 20
    lineHeight: fontSize.xl * lineHeight.tight,
    fontWeight: fontWeight.semibold,
    letterSpacing: letterSpacing.normal,
  },
  h5: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSize.lg,       // 18
    lineHeight: fontSize.lg * lineHeight.tight,
    fontWeight: fontWeight.semibold,
    letterSpacing: letterSpacing.normal,
  },
  subtitle: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.md,       // 16
    lineHeight: fontSize.md * lineHeight.normal,
    fontWeight: fontWeight.medium,
    letterSpacing: letterSpacing.normal,
  },
  body: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.base,     // 14
    lineHeight: fontSize.base * lineHeight.body,
    fontWeight: fontWeight.regular,
    letterSpacing: letterSpacing.normal,
  },
  bodySmall: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,       // 12
    lineHeight: fontSize.sm * lineHeight.body,
    fontWeight: fontWeight.regular,
    letterSpacing: letterSpacing.normal,
  },
  caption: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,       // 12
    lineHeight: fontSize.sm * lineHeight.normal,
    fontWeight: fontWeight.regular,
    letterSpacing: letterSpacing.wide,
  },
  captionTiny: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,       // 10
    lineHeight: fontSize.xs * lineHeight.normal,
    fontWeight: fontWeight.regular,
    letterSpacing: letterSpacing.wider,
  },
  button: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSize.base,     // 14
    lineHeight: fontSize.base * lineHeight.tight,
    fontWeight: fontWeight.semibold,
    letterSpacing: letterSpacing.wide,
  },
  buttonSmall: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSize.sm,       // 12
    lineHeight: fontSize.sm * lineHeight.tight,
    fontWeight: fontWeight.semibold,
    letterSpacing: letterSpacing.wide,
  },
  label: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.sm,       // 12
    lineHeight: fontSize.sm * lineHeight.normal,
    fontWeight: fontWeight.medium,
    letterSpacing: letterSpacing.normal,
  },
} as const;

// ---------------------------------------------------------------------------
// 6. BORDER RADIUS SCALE
// ---------------------------------------------------------------------------

export const borderRadius = {
  none: 0,
  xs: 2,
  sm: 4,
  md: 8,
  lg: 12,
  xl: 16,
  '2xl': 20,
  '3xl': 24,
  full: 9999, // Pills and circular elements
} as const;

// ---------------------------------------------------------------------------
// 7. SHADOW / ELEVATION PRESETS (React Native style)
// ---------------------------------------------------------------------------
// Levels 0–5: 0 = no elevation, 5 = highest (modals, toasts).
// Usage: shadow[1] => { shadowColor, shadowOffset, shadowOpacity, shadowRadius, elevation }
// ---------------------------------------------------------------------------

export interface ShadowStyle {
  shadowColor: string;
  shadowOffset: { width: number; height: number };
  shadowOpacity: number;
  shadowRadius: number;
  elevation: number;
}

export const shadows: Record<number, ShadowStyle> = {
  0: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  1: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  2: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  3: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  4: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
  },
  5: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 16,
  },
} as const;

// ---------------------------------------------------------------------------
// 8. Z-INDEX SCALE
// ---------------------------------------------------------------------------

export const zIndex = {
  base: 0,
  dropdown: 10,
  sticky: 20,
  header: 30,
  overlay: 40,
  modal: 50,
  toast: 60,
  tooltip: 70,
  loadingOverlay: 80,
} as const;

// ---------------------------------------------------------------------------
// 9. ANIMATION & TRANSITIONS
// ---------------------------------------------------------------------------

export const animation = {
  // -- Durations (ms) ------------------------------------------------------
  duration: {
    instant: 100,
    fast: 150,
    normal: 250,
    slow: 400,
    xslow: 600,
  },

  // -- Easing functions for Animated API -----------------------------------
  easing: {
    // Standard ease-in-out for most UI transitions
    standard: [0.4, 0.0, 0.2, 1] as const,
    // Decelerate (enter) — elements appearing on screen
    decelerate: [0.0, 0.0, 0.2, 1] as const,
    // Accelerate (exit) — elements leaving screen
    accelerate: [0.4, 0.0, 1, 1] as const,
    // Spring-like overshoot for emphasis
    emphasize: [0.2, 0.0, 0.0, 1] as const,
  },

  // -- Reanimated vs Animated API guidance (documented, not executable) -----
  // Use Animated API for:
  //   - Simple opacity/transform fades
  //   - Layout transitions (LayoutAnimation)
  //   - Scroll-driven values (interpolate with scrollOffset)
  // Use Reanimated (react-native-reanimated) for:
  //   - Gesture-driven animations (pan, pinch, swipe)
  //   - Spring-based animations
  //   - Shared Element Transitions
  //   - UI-thread animations (worklets)
  //   - Complex chained/sequenced animations
} as const;

// ---------------------------------------------------------------------------
// 10. LAYOUT GRID
// ---------------------------------------------------------------------------

export const layout = {
  // -- Screen --------------------------------------------------------------
  screenPaddingHorizontal: spacing[4],       // 16px
  screenPaddingVertical: spacing[4],         // 16px
  screenPaddingTop: spacing[4],              // 16px (extra if no SafeAreaView)

  // -- Content -------------------------------------------------------------
  contentMaxWidth: 480,                      // Max readable width on tablets
  contentGap: spacing[4],                    // 16px — standard gap between sections

  // -- Cards ---------------------------------------------------------------
  cardPadding: spacing[4],                   // 16px
  cardBorderRadius: borderRadius.lg,         // 12px
  cardGap: spacing[3],                       // 12px between stacked cards

  // -- List ----------------------------------------------------------------
  listItemHeight: 56,
  listItemGap: spacing[2],                   // 8px

  // -- Buttons -------------------------------------------------------------
  buttonMinHeight: 48,                       // Touch target ≥ 44px
  buttonMinWidth: 48,
  buttonPaddingHorizontal: spacing[6],       // 24px
  buttonBorderRadius: borderRadius.lg,       // 12px

  // -- Inputs --------------------------------------------------------------
  inputHeight: 48,
  inputPaddingHorizontal: spacing[4],        // 16px
  inputBorderRadius: borderRadius.lg,        // 12px

  // -- Chips ---------------------------------------------------------------
  chipHeight: 40, // + hitSlop reaches the 44px touch target
  chipPaddingHorizontal: spacing[3],         // 12px
  chipBorderRadius: borderRadius.full,       // 9999px (pill)

  // -- Avatar sizes --------------------------------------------------------
  avatar: {
    sm: 32,
    md: 48,
    lg: 64,
    xl: 80,
  },

  // -- Icon sizes -----------------------------------------------------------
  icon: {
    xs: 12,
    sm: 16,
    md: 20,
    lg: 24,
    xl: 32,
  },

  // -- SafeArea usage pattern (see useSafeArea hook documentation) ----------
  // Wrap root screens in <SafeAreaView edges={['top']}> for status bar.
  // Use edges={['bottom']} for modals with home indicator.
  // Use edges={[]} + manual padding when background should bleed.
} as const;

// ---------------------------------------------------------------------------
// 11. BREAKPOINTS (for use with useWindowDimensions)
// ---------------------------------------------------------------------------

export const breakpoints = {
  phone: 0,
  phoneWide: 375,
  tablet: 768,
  desktop: 1024,
  wide: 1280,
} as const;

/** Content column widths per surface (responsive spec). */
export const contentWidth = {
  worker: 640,
  employer: 1120,
  admin: 1200,
  auth: 440,
  form: 720,
} as const;

// ---------------------------------------------------------------------------
// 12. ACCESSIBILITY CONSTANTS
// ---------------------------------------------------------------------------

export const accessibility = {
  // -- Touch targets (minimum 44x44 per WCAG 2.5.5) ------------------------
  minTouchTarget: 44,
  minTouchTargetSmall: 32,   // For inline icon buttons with visible text

  // -- Color contrast ratios (WCAG 2.1 AA) ---------------------------------
  // Normal text (< 18px): 4.5:1
  // Large text (≥ 18px bold or ≥ 24px): 3:1
  contrastRatioNormal: 4.5,
  contrastRatioLarge: 3.0,

  // -- Focus indicators ----------------------------------------------------
  focusBorderWidth: 2,
  focusBorderColor: palette.primary[500],

  // -- Reduce motion -------------------------------------------------------
  prefersReducedMotion: false, // Detected at runtime, default for non-animated
} as const;

// ---------------------------------------------------------------------------
// 12b. STATUS TONES — one mapping for match/shift/fee/invoice/dispute states.
// Always rendered with a text label (never colour alone). fg/bg pairs meet
// WCAG AA for the 12px semibold badge text.
// ---------------------------------------------------------------------------

export type StatusTone = 'primary' | 'success' | 'warning' | 'error' | 'neutral' | 'accent';

export const statusTones: Record<StatusTone, { fg: string; bg: string; dot: string }> = {
  primary: { fg: palette.primary[300], bg: palette.primary[50], dot: palette.primary[400] },
  success: { fg: palette.success[300], bg: palette.success[50], dot: palette.success[400] },
  warning: { fg: palette.warning[300], bg: palette.warning[50], dot: palette.warning[400] },
  error: { fg: palette.error[300], bg: palette.error[50], dot: palette.error[400] },
  neutral: { fg: '#C6CFE8', bg: '#1A2350', dot: '#93A0C4' },
  accent: { fg: palette.accent[300], bg: palette.accent[50], dot: palette.accent[400] },
};

// ---------------------------------------------------------------------------
// 12c. DISCOVER DECK (Phase 8 refinement — Ajju: premium swipe experience)
// Code-drawn category hero art: [deep, vivid, glow] per category. White text
// sits on the deep end / scrim (AA); vivid is art only, never body text.
// Stamp colours are filled/bordered labels with text, never colour alone.
// ---------------------------------------------------------------------------

export const discover = {
  cardRadius: 28,
  heroHeightRatio: 0.38,
  stamp: {
    like: { fg: palette.success[300], bg: 'rgba(5,46,34,0.92)', border: palette.success[400] },
    pass: { fg: palette.error[300], bg: 'rgba(61,10,20,0.92)', border: palette.error[400] },
    super: { fg: palette.primary[300], bg: 'rgba(34,26,77,0.94)', border: palette.primary[400] },
  },
  action: {
    pass: { bg: '#1A1030', fg: palette.error[400], ring: '#7F1D1D' },
    super: { bg: '#1A1440', fg: palette.primary[300], ring: palette.primary[200] },
    like: { bg: palette.success[600], fg: colors.textInverse, ring: palette.success[200] },
    undo: { bg: '#1A1830', fg: palette.accent[400], ring: '#713F12' },
  },
  categoryArt: {
    promoter: { deep: '#3B0764', vivid: '#9333EA', glow: '#E879F9', icon: 'megaphone' },
    usher: { deep: '#082F49', vivid: '#0284C7', glow: '#38BDF8', icon: 'people' },
    event_hospitality: { deep: '#431407', vivid: '#EA580C', glow: '#FBBF24', icon: 'restaurant' },
    cafe: { deep: '#292524', vivid: '#B45309', glow: '#F59E0B', icon: 'cafe' },
    warehouse: { deep: '#022C22', vivid: '#059669', glow: '#34D399', icon: 'cube' },
    retail: { deep: '#500724', vivid: '#DB2777', glow: '#F472B6', icon: 'storefront' },
    other: { deep: palette.navy[900], vivid: palette.primary[600], glow: palette.secondary[400], icon: 'briefcase' },
  },
  scrim: 'rgba(4,6,24,0.74)',
  brandGradient: ['#2E1065', '#7C3AED', '#D946EF'] as const,
  glassPill: 'rgba(8,10,32,0.78)',
} as const;

// ---------------------------------------------------------------------------
// 13. EXPORT AGGREGATOR
// ---------------------------------------------------------------------------

const theme = {
  palette,
  colors,
  spacing,
  typography,
  fontFamily,
  fontSize,
  fontWeight,
  lineHeight,
  letterSpacing,
  borderRadius,
  shadows,
  zIndex,
  animation,
  layout,
  breakpoints,
  contentWidth,
  statusTones,
  accessibility,
  discover,
} as const;

export type Theme = typeof theme;
export default theme;
