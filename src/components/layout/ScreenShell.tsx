// =============================================================================
// ShiftMatch V3 — ScreenShell Layout Component
// =============================================================================
// Wraps every screen with SafeAreaView, StatusBar, and consistent padding.
// Usage: <ScreenShell edges={['top']}><YourScreen /></ScreenShell>
// =============================================================================

import React from 'react';
import { View, StatusBar, ViewStyle, StyleProp } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../constants';

export interface ScreenShellProps {
  children: React.ReactNode;
  /** SafeArea edges. Default: ['top'] */
  edges?: ('top' | 'bottom' | 'left' | 'right')[];
  /** Background color override */
  backgroundColor?: string;
  /** Padding preset */
  padding?: 'none' | 'standard' | 'wide';
  style?: StyleProp<ViewStyle>;
}

export const ScreenShell: React.FC<ScreenShellProps> = ({
  children,
  edges = ['top'],
  backgroundColor,
  padding = 'standard',
  style,
}) => {
  const { theme } = useTheme();
  const { colors, spacing } = theme;
  const bgColor = backgroundColor || colors.background;

  const paddingHorizontal =
    padding === 'none' ? 0 : padding === 'wide' ? spacing[6] : spacing[4];
  const paddingVertical = padding === 'none' ? 0 : spacing[4];

  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: bgColor }}>
      <StatusBar
        barStyle={theme.mode === 'dark' ? 'light-content' : 'dark-content'}
        backgroundColor={bgColor}
      />
      <View
        style={[
          { flex: 1, paddingHorizontal, paddingVertical },
          style,
        ]}
      >
        {children}
      </View>
    </SafeAreaView>
  );
};
