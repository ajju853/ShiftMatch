import { Platform, Vibration } from 'react-native';

/**
 * Guarded haptics: native Vibration API, web navigator.vibrate where the
 * browser supports it. Every call is try/catch — haptics must never break a
 * swipe. No extra native dependency.
 */
const vibrate = (pattern: number | number[]) => {
  try {
    if (Platform.OS === 'web') {
      const nav = typeof navigator !== 'undefined' ? navigator : undefined;
      nav?.vibrate?.(pattern);
    } else {
      Vibration.vibrate(pattern);
    }
  } catch {
    // Guarded: unsupported device/browser — silently skip.
  }
};

export const Haptics = {
  notificationAsync: async (type?: number): Promise<void> => {
    vibrate(type === 2 ? [0, 40, 60, 40] : type === 3 ? [0, 70, 50, 70] : [0, 35, 40, 35]);
  },
  impactAsync: async (style?: number): Promise<void> => {
    vibrate(style === 3 ? 45 : style === 2 ? 28 : 14);
  },
  selectionAsync: async (): Promise<void> => {
    vibrate(8);
  },
  NotificationFeedbackType: { Success: 1, Warning: 2, Error: 3 },
  ImpactFeedbackStyle: { Light: 1, Medium: 2, Heavy: 3 },
};
