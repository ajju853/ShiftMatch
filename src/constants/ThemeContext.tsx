// =============================================================================
// ShiftMatch V3 — Theme Context & Provider
// =============================================================================
// Provides runtime light/dark/system theme switching with persistence.
// Wrap <ThemeProvider> at the root of the app to enable useTheme() everywhere.
// =============================================================================

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  ReactNode,
} from 'react';
import { useColorScheme, StatusBar } from 'react-native';
import { colors, palette, spacing, typography, shadows, borderRadius, layout, zIndex } from './theme';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type ThemeMode = 'light' | 'dark' | 'system';

interface ThemeContextValue {
  /** Currently active mode: 'light' or 'dark' (resolved if system) */
  mode: 'light' | 'dark';
  /** User preference: 'light' | 'dark' | 'system' */
  preference: ThemeMode;
  /** Set user preference */
  setPreference: (mode: ThemeMode) => void;
  /** Toggle between light and dark */
  toggleTheme: () => void;
  /** Resolved color tokens for the current theme */
  theme: ResolvedTheme;
  /** Whether the user prefers reduced motion */
  prefersReducedMotion: boolean;
}

/** The shape of a complete set of color tokens (keys only, values are generic strings) */
type ThemeColorSet = {
  [K in keyof typeof themeColors.light]: string;
};

/** All semantic tokens flattened into a single 'light' or 'dark' object */
export interface ResolvedTheme {
  mode: 'light' | 'dark';
  colors: ThemeColorSet;
  palette: typeof palette;
  spacing: typeof spacing;
  typography: typeof typography;
  borderRadius: typeof borderRadius;
  shadows: typeof shadows;
  layout: typeof layout;
  zIndex: typeof zIndex;
}

// ---------------------------------------------------------------------------
// Split colors into light/dark branches for easy resolution
// ---------------------------------------------------------------------------

export const themeColors = {
  light: {
    background: palette.neutral[50],
    surface: '#FFFFFF',
    surfaceAlt: palette.neutral[100],
    surfaceElevated: '#FFFFFF',
    overlay: 'rgba(0, 0, 0, 0.5)',
    textPrimary: palette.neutral[900],
    textSecondary: palette.neutral[600],
    textTertiary: palette.neutral[400],
    textInverse: '#FFFFFF',
    textOnPrimary: '#FFFFFF',
    textOnSecondary: '#FFFFFF',
    textOnAccent: palette.neutral[900],
    textLink: palette.primary[600],
    primary: palette.primary[600],
    primaryLight: palette.primary[400],
    primaryDark: palette.primary[800],
    secondary: palette.secondary[500],
    secondaryLight: palette.secondary[300],
    accent: palette.accent[500],
    accentLight: palette.accent[200],
    gradientStart: palette.primary[600],
    gradientEnd: palette.primary[900],
    success: palette.success[500],
    successLight: palette.success[200],
    successBackground: palette.success[50],
    warning: palette.warning[500],
    warningLight: palette.warning[200],
    warningBackground: palette.warning[50],
    error: palette.error[500],
    errorLight: palette.error[200],
    errorBackground: palette.error[50],
    border: palette.neutral[200],
    borderLight: palette.neutral[100],
    borderFocus: palette.primary[500],
    borderError: palette.error[500],
    borderSuccess: palette.success[500],
    pressed: palette.neutral[200],
    disabledBackground: palette.neutral[200],
    disabledText: palette.neutral[400],
    skeleton: palette.neutral[200],
    skeletonHighlight: palette.neutral[50],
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
    inputBackground: palette.neutral[50],
    inputBorder: palette.neutral[200],
    inputFocusBorder: palette.primary[600],
    cardShadow: 'rgba(0, 0, 0, 0.06)',
    shadowColor: '#000000',
    mapPlaceholder: palette.neutral[200],
    logout: palette.error[500],
    editButton: palette.primary[600],
  },
  dark: {
    background: palette.neutral[950],
    surface: palette.neutral[900],
    surfaceAlt: palette.neutral[800],
    surfaceElevated: palette.neutral[800],
    overlay: 'rgba(0, 0, 0, 0.7)',
    textPrimary: palette.neutral[50],
    textSecondary: palette.neutral[300],
    textTertiary: palette.neutral[500],
    textInverse: '#FFFFFF',
    textOnPrimary: '#FFFFFF',
    textOnSecondary: '#FFFFFF',
    textOnAccent: palette.neutral[900],
    textLink: palette.primary[400],
    primary: palette.primary[400],
    primaryLight: palette.primary[300],
    primaryDark: palette.primary[600],
    secondary: palette.secondary[400],
    secondaryLight: palette.secondary[300],
    accent: palette.accent[400],
    accentLight: palette.accent[300],
    gradientStart: palette.primary[500],
    gradientEnd: palette.primary[800],
    success: palette.success[400],
    successLight: palette.success[300],
    successBackground: 'rgba(16, 185, 129, 0.15)',
    warning: palette.warning[400],
    warningLight: palette.warning[300],
    warningBackground: 'rgba(249, 115, 22, 0.15)',
    error: palette.error[400],
    errorLight: palette.error[300],
    errorBackground: 'rgba(239, 68, 68, 0.15)',
    border: palette.neutral[700],
    borderLight: palette.neutral[800],
    borderFocus: palette.primary[400],
    borderError: palette.error[400],
    borderSuccess: palette.success[400],
    pressed: palette.neutral[700],
    disabledBackground: palette.neutral[800],
    disabledText: palette.neutral[600],
    skeleton: palette.neutral[800],
    skeletonHighlight: palette.neutral[700],
    star: palette.accent[400],
    starEmpty: palette.neutral[600],
    chipBackground: 'rgba(79, 70, 229, 0.2)',
    chipText: palette.primary[300],
    skillSelected: palette.primary[500],
    skillUnselected: palette.neutral[800],
    skillTextSelected: '#FFFFFF',
    skillTextUnselected: palette.neutral[300],
    sliderTrack: palette.neutral[700],
    sliderActive: palette.primary[400],
    stepActive: palette.primary[400],
    stepCompleted: palette.success[400],
    stepInactive: palette.neutral[700],
    inputBackground: palette.neutral[800],
    inputBorder: palette.neutral[700],
    inputFocusBorder: palette.primary[400],
    cardShadow: 'rgba(0, 0, 0, 0.3)',
    shadowColor: '#000000',
    mapPlaceholder: palette.neutral[800],
    logout: palette.error[400],
    editButton: palette.primary[400],
  },
} as const;

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

// ---------------------------------------------------------------------------
// Storage key (AsyncStorage)
// ---------------------------------------------------------------------------

const STORAGE_KEY = '@shiftmatch/theme_preference';

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

interface ThemeProviderProps {
  children: ReactNode;
  /** Optional initial preference (defaults to 'system') */
  initialPreference?: ThemeMode;
}

export const ThemeProvider: React.FC<ThemeProviderProps> = ({
  children,
  initialPreference = 'system',
}) => {
  const systemColorScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemeMode>(initialPreference);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  // -- Persist preference to AsyncStorage ----------------------------------
  useEffect(() => {
    try {
      const AsyncStorage = require('@react-native-async-storage/async-storage').default;
      AsyncStorage.setItem(STORAGE_KEY, preference);
    } catch {
      // Storage not available — continue without persistence
    }
  }, [preference]);

  // -- Load stored preference on mount -------------------------------------
  useEffect(() => {
    try {
      const AsyncStorage = require('@react-native-async-storage/async-storage').default;
      AsyncStorage.getItem(STORAGE_KEY).then((stored: string | null) => {
        if (stored === 'light' || stored === 'dark' || stored === 'system') {
          setPreferenceState(stored);
        }
      });
    } catch {
      // ignore
    }
  }, []);

  // -- Reduce motion detection (Accessibility API) -------------------------
  useEffect(() => {
    try {
      const AccessibilityInfo = require('react-native').AccessibilityInfo;
      AccessibilityInfo.isReduceMotionEnabled().then((enabled: boolean) => {
        setPrefersReducedMotion(enabled);
      });
      const subscription = AccessibilityInfo.addEventListener(
        'reduceMotionChanged',
        (enabled: boolean) => setPrefersReducedMotion(enabled),
      );
      return () => subscription?.remove();
    } catch {
      // ignore
    }
  }, []);

  // -- Resolve current mode ------------------------------------------------
  const mode = useMemo<'light' | 'dark'>(() => {
    if (preference === 'system') {
      return systemColorScheme === 'dark' ? 'dark' : 'light';
    }
    return preference;
  }, [preference, systemColorScheme]);

  // -- Resolved theme object -----------------------------------------------
  const theme = useMemo<ResolvedTheme>(
    () => ({
      mode,
      colors: mode === 'dark' ? themeColors.dark : themeColors.light,
      palette,
      spacing,
      typography,
      borderRadius,
      shadows,
      layout,
      zIndex,
    }),
    [mode],
  );

  // -- Setters -------------------------------------------------------------
  const setPreference = useCallback((newMode: ThemeMode) => {
    setPreferenceState(newMode);
  }, []);

  const toggleTheme = useCallback(() => {
    setPreferenceState((prev) => {
      if (prev === 'system') {
        return systemColorScheme === 'dark' ? 'light' : 'dark';
      }
      return prev === 'dark' ? 'light' : 'dark';
    });
  }, [systemColorScheme]);

  // -- Value ---------------------------------------------------------------
  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      preference,
      setPreference,
      toggleTheme,
      theme,
      prefersReducedMotion,
    }),
    [mode, preference, setPreference, toggleTheme, theme, prefersReducedMotion],
  );

  return (
    <ThemeContext.Provider value={value}>
      <StatusBar
        barStyle={mode === 'dark' ? 'light-content' : 'dark-content'}
        backgroundColor={theme.colors.background}
      />
      {children}
    </ThemeContext.Provider>
  );
};

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a <ThemeProvider>');
  }
  return ctx;
}

// ---------------------------------------------------------------------------
// Usage example:
//
// // App.tsx
// import { ThemeProvider } from './src/constants/ThemeContext';
// export default function App() {
//   return (
//     <ThemeProvider>
//       <NavigationContainer>
//         <RootNavigator />
//       </NavigationContainer>
//     </ThemeProvider>
//   );
// }
//
// // In any component:
// const { theme, toggleTheme, mode } = useTheme();
// <View style={{ backgroundColor: theme.colors.background }}>
//   <Text style={{ color: theme.colors.textPrimary }}>Hello</Text>
// </View>
// ---------------------------------------------------------------------------
