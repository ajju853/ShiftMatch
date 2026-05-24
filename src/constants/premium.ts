import { Platform } from 'react-native';

export const PREMIUM_COLORS = {
  primary: '#2563EB',
  primaryDark: '#1D4ED8',
  primaryLight: '#60A5FA',
  primaryGradient: ['#2563EB', '#3B82F6'] as readonly [string, string],

  secondary: '#059669',
  secondaryDark: '#047857',
  secondaryLight: '#34D399',
  secondaryGradient: ['#059669', '#10B981'] as readonly [string, string],

  accent: '#F59E0B',
  accentLight: '#FBBF24',

  success: '#10B981',
  successDark: '#0D9668',

  warning: '#F59E0B',

  background: '#FFFFFF',
  backgroundSecondary: '#F8FAFC',
  backgroundTertiary: '#F1F5F9',

  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textTertiary: '#94A3B8',
  textInverse: '#FFFFFF',

  overlayLight: 'rgba(255, 255, 255, 0.95)',
  overlayDark: 'rgba(15, 23, 42, 0.8)',
  glassEffect: 'rgba(255, 255, 255, 0.7)',

  online: '#10B981',
  offline: '#94A3B8',

  shadowLight: 'rgba(0, 0, 0, 0.04)',
  shadowMedium: 'rgba(0, 0, 0, 0.08)',
  shadowHeavy: 'rgba(0, 0, 0, 0.12)',
} as const;

const font = Platform.select({
  ios: { regular: 'SF Pro Text', medium: 'SF Pro Text Medium', semibold: 'SF Pro Text Semibold', bold: 'SF Pro Text Bold' },
  default: { regular: undefined, medium: undefined, semibold: undefined, bold: undefined },
});

export const USE_NATIVE_DRIVER = Platform.OS !== 'web';

export const createShadow = (y: number, opacity: number, blur: number, elevationVal?: number) => {
  const el = elevationVal ?? Math.min(blur, 24);
  return Platform.select({
    web: { boxShadow: `0 ${y}px ${blur}px rgba(0,0,0,${opacity})` },
    default: { shadowColor: '#000', shadowOffset: { width: 0, height: y }, shadowOpacity: opacity, shadowRadius: blur, elevation: el },
  }) as any;
};

export const TYPOGRAPHY = {
  display: { fontSize: 56, lineHeight: 64, fontWeight: '800' as const, letterSpacing: -1.2 },
  titleLarge: { fontSize: 34, lineHeight: 40, fontWeight: '700' as const, letterSpacing: -0.5 },
  title: { fontSize: 28, lineHeight: 34, fontWeight: '700' as const, letterSpacing: -0.3 },
  headline: { fontSize: 20, lineHeight: 28, fontWeight: '600' as const, letterSpacing: -0.2 },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' as const },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '500' as const, letterSpacing: 0.3 },
  small: { fontSize: 11, lineHeight: 14, fontWeight: '500' as const, letterSpacing: 0.5 },
} as const;
