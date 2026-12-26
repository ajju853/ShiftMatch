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
  // Vivid blue (owner design reference, Phase 8): white text on 600 = 5.17:1.
  primary: {
    50: '#EFF6FF',
    100: '#DBEAFE',
    200: '#BFDBFE',
    300: '#93C5FD',
    400: '#60A5FA',
    500: '#3B82F6',
    600: '#2563EB',
    700: '#1D4ED8',
    800: '#1E40AF',
    900: '#1E3A8A',
    950: '#172554',
  },
  // Deep navy brand surface (sidebar, auth hero, earnings header).
  navy: {
    700: '#16336B',
    800: '#0F2A5C',
    900: '#0A1F44',
    950: '#061633',
  },

  // --- Secondary: Cyan -----------------------------------------------------
  secondary: {
    50: '#ECFEFF',
    100: '#CFFAFE',
    200: '#A5F3FC',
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
    50: '#FFFBEB',
    100: '#FEF3C7',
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
    50: '#ECFDF5',
    100: '#D1FAE5',
    200: '#A7F3D0',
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
    50: '#FFF7ED',
    100: '#FFEDD5',
    200: '#FED7AA',
    300: '#FDBA74',
    400: '#FB923C',
    500: '#F97316',
    600: '#EA580C',
    700: '#C2410C',
    800: '#9A3412',
    900: '#7C2D12',
    950: '#431407',
  },

  // --- Error: Red ----------------------------------------------------------
  error: {
    50: '#FEF2F2',
    100: '#FEE2E2',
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
    50: '#F8FAFC',
    100: '#F1F5F9',
    200: '#E2E8F0',
    300: '#CBD5E1',
    400: '#94A3B8',
    500: '#64748B',
    600: '#475569',
    700: '#334155',
    800: '#1E293B',
    900: '#0F172A',
    950: '#020617',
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
  background: '#EDF2F9', // light blue-grey app background (reference)
  surface: '#FFFFFF',
  surfaceAlt: '#E4ECF6',
  surfaceElevated: '#FFFFFF',
  overlay: 'rgba(6, 22, 51, 0.55)',
  sidebarBackground: palette.navy[900],
  sidebarSurface: palette.navy[800],
  sidebarText: '#C7D6F2',
  sidebarTextActive: '#FFFFFF',
  sidebarBorder: 'rgba(255,255,255,0.10)',

  // -- Text ---------------------------------------------------------------
  textPrimary: '#10233F',
  textSecondary: palette.neutral[600],
  // neutral[500] (#64748B, 4.76:1 on white) — neutral[400] failed WCAG AA
  // for body/meta text (2.56:1) in the Phase 8 audit.
  textTertiary: palette.neutral[500],
  textInverse: '#FFFFFF',
  textOnPrimary: '#FFFFFF',
  textOnSecondary: '#FFFFFF',
  textOnAccent: palette.neutral[900],
  textLink: palette.primary[600],

  // -- Brand --------------------------------------------------------------
  primary: palette.primary[600],
  primaryLight: palette.primary[400],
  primaryDark: palette.primary[800],
  secondary: palette.secondary[500],
  secondaryLight: palette.secondary[300],
  accent: palette.accent[500],
  accentLight: palette.accent[200],

  // -- Feedback -----------------------------------------------------------
  // Filled surfaces with white text use the 600/700 shades (500 fails AA).
  success: palette.success[600],
  successDark: palette.success[700],
  successLight: palette.success[200],
  successBackground: palette.success[50],
  warning: palette.warning[600],
  warningDark: palette.warning[700],
  warningLight: palette.warning[200],
  warningBackground: palette.warning[50],
  error: palette.error[600],
  errorDark: palette.error[700],
  errorLight: palette.error[200],
  errorBackground: palette.error[50],

  // -- Borders ------------------------------------------------------------
  border: palette.neutral[200],
  borderLight: palette.neutral[100],
  borderFocus: palette.primary[500],
  borderError: palette.error[600],
  borderSuccess: palette.success[600],

  // -- Interactive States --------------------------------------------------
  pressed: palette.neutral[200],
  disabledBackground: palette.neutral[200],
  disabledText: palette.neutral[500],
  skeleton: palette.neutral[200],
  skeletonHighlight: palette.neutral[50],

  // -- Component-specific --------------------------------------------------
  star: palette.accent[500],
  starEmpty: palette.neutral[200],
  chipBackground: palette.primary[50],
  chipText: palette.primary[600],
  skillSelected: palette.primary[600],
  skillUnselected: palette.neutral[100],
  skillTextSelected: '#FFFFFF',
  skillTextUnselected: palette.neutral[600],
  sliderTrack: palette.neutral[200],
  sliderActive: palette.primary[600],
  stepActive: palette.primary[600],
  stepCompleted: palette.success[600],
  stepInactive: palette.neutral[200],
  inputBackground: palette.neutral[50],
  inputBorder: palette.neutral[200],
  inputFocusBorder: palette.primary[600],

  // -- Shadows ------------------------------------------------------------
  cardShadow: 'rgba(0, 0, 0, 0.06)',
  shadowColor: '#000000',

  // -- Maps ---------------------------------------------------------------
  mapPlaceholder: palette.neutral[200],

  // -- Misc ---------------------------------------------------------------
  logout: palette.error[600],
  editButton: palette.primary[600],

  // -- Dark mode overrides (used by useTheme hook) -------------------------
  dark: {
    background: palette.neutral[950],
    surface: palette.neutral[900],
    surfaceAlt: palette.neutral[800],
    surfaceElevated: palette.neutral[800],
    overlay: 'rgba(0, 0, 0, 0.7)',
    textPrimary: palette.neutral[50],
    textSecondary: palette.neutral[300],
    textTertiary: palette.neutral[500],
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
  primary: { fg: palette.primary[700], bg: palette.primary[50], dot: palette.primary[600] },
  success: { fg: palette.success[800], bg: palette.success[50], dot: palette.success[600] },
  warning: { fg: palette.warning[800], bg: palette.warning[50], dot: palette.warning[600] },
  error: { fg: palette.error[700], bg: palette.error[50], dot: palette.error[600] },
  neutral: { fg: palette.neutral[700], bg: palette.neutral[100], dot: palette.neutral[500] },
  accent: { fg: palette.accent[800], bg: palette.accent[50], dot: palette.accent[600] },
};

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
} as const;

export type Theme = typeof theme;
export default theme;
