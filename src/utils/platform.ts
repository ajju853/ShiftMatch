import { Platform, ViewStyle } from 'react-native';

/** Salvaged from the deleted premium.ts (Phase 8 design-system consolidation):
 *  these are platform utilities, not design tokens. Tokens live in theme.ts. */
export const USE_NATIVE_DRIVER = Platform.OS !== 'web';

/** Cross-platform shadow: boxShadow on web, elevation/shadow* on native. */
export const createShadow = (
  y: number,
  opacity: number,
  blur: number,
  elevationVal?: number,
): ViewStyle => {
  const el = elevationVal ?? Math.min(blur, 24);
  if (Platform.OS === 'web') {
    return { boxShadow: `0 ${y}px ${blur}px rgba(15,23,42,${opacity})` } as ViewStyle;
  }
  return {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: y },
    shadowOpacity: opacity,
    shadowRadius: blur,
    elevation: el,
  };
};

export const isWeb = Platform.OS === 'web';
