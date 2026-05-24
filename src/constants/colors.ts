// =============================================================================
// ShiftMatch V3 — Colors (Legacy compatibility layer)
// =============================================================================
// All color tokens have moved to src/constants/theme.ts.
// This file re-exports the flat COLORS object for existing imports.
// NEW CODE: import { theme, colors, palette } from './theme';
// =============================================================================

import { palette } from './theme';

export const COLORS = {
  primary: palette.primary[600],
  primaryDark: palette.primary[800],
  primaryLight: palette.primary[400],
  secondary: palette.secondary[500],
  secondaryDark: palette.secondary[700],
  secondaryLight: palette.secondary[300],
  accent: palette.accent[500],
  accentLight: palette.accent[200],
  success: palette.success[500],
  successLight: palette.success[200],
  error: palette.error[500],
  errorLight: palette.error[200],
  warning: palette.warning[500],
  warningLight: palette.warning[200],
  background: palette.neutral[50],
  surface: '#FFFFFF',
  surfaceAlt: palette.neutral[100],
  border: palette.neutral[200],
  borderLight: palette.neutral[100],
  text: palette.neutral[900],
  textLight: palette.neutral[600],
  textLighter: palette.neutral[400],
  textPrimary: palette.neutral[900],
  textSecondary: palette.neutral[600],
  textTertiary: palette.neutral[400],
  textInverse: '#FFFFFF',
  overlay: 'rgba(0, 0, 0, 0.5)',
  shadow: 'rgba(0, 0, 0, 0.08)',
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
  stepCompleted: palette.success[500],
  stepInactive: palette.neutral[200],
  gradientStart: palette.primary[600],
  gradientEnd: palette.primary[900],
  logout: palette.error[500],
  editButton: palette.primary[600],
  mapPlaceholder: palette.neutral[200],
  inputBackground: palette.neutral[50],
  inputBorder: palette.neutral[200],
  inputFocusBorder: palette.primary[600],
  disabledBackground: palette.neutral[200],
  disabledText: palette.neutral[400],
  cardShadow: 'rgba(0, 0, 0, 0.06)',
} as const;
