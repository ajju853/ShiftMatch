import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { colors, palette } from '../../constants/theme';

/**
 * ShiftMatch logo mark, drawn in code (no image asset): a bold "S" with a
 * lightning flash cut through it, on a deep-navy rounded square.
 * Variants: onDark (sidebar/hero), onLight (top bar / auth).
 */
export const LogoMark: React.FC<{ size?: number; onDark?: boolean }> = ({ size = 36 }) => (
  <View
    style={[
      styles.mark,
      {
        width: size,
        height: size,
        borderRadius: size * 0.28,
        backgroundColor: palette.primary[600],
        ...(Platform.OS === 'web'
          ? ({ backgroundImage: 'linear-gradient(135deg, #7C3AED 0%, #D946EF 130%)' } as object)
          : null),
      },
    ]}
    accessibilityLabel="ShiftMatch logo">
    <Text
      style={[
        styles.markLetter,
        { fontSize: size * 0.58, lineHeight: size * 0.72 },
      ]}>
      S
    </Text>
    <Ionicons
      name="flash"
      size={size * 0.42}
      color={palette.accent[400]}
      style={[styles.markFlash, { right: size * 0.06, bottom: size * 0.08 }]}
    />
  </View>
);

export const BrandLockup: React.FC<{
  onDark?: boolean;
  size?: number;
  tagline?: string;
}> = ({ onDark = false, size = 36, tagline }) => (
  <View style={styles.lockup} accessibilityLabel="ShiftMatch">
    <LogoMark size={size} onDark={onDark} />
    <View>
      <Text
        style={[
          styles.wordmark,
          { color: colors.textPrimary, fontSize: size * 0.58 },
        ]}>
        Shift<Text style={{ color: palette.primary[300] }}>Match</Text>
      </Text>
      {tagline ? (
        <Text style={[styles.tagline, { color: onDark ? colors.sidebarText : colors.textSecondary }]}>
          {tagline}
        </Text>
      ) : null}
    </View>
  </View>
);

/** Circular profile-completion ring (border-arc approximation, no SVG dep). */
export const ProgressRing: React.FC<{ percent: number; size?: number; onDark?: boolean }> = ({
  percent,
  size = 64,
  onDark = false,
}) => {
  const clamped = Math.max(0, Math.min(100, percent));
  const arc = colors.success;
  const track = onDark ? 'rgba(255,255,255,0.25)' : colors.surfaceAlt;
  const borderFor = (threshold: number) => (clamped >= threshold ? arc : track);
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={`Profile ${Math.round(clamped)} percent complete`}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped) }}
      style={[
        styles.ring,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderTopColor: borderFor(1),
          borderRightColor: borderFor(26),
          borderBottomColor: borderFor(51),
          borderLeftColor: borderFor(76),
        },
      ]}>
      <Text
        style={[
          styles.ringText,
          { color: onDark ? colors.textInverse : colors.textPrimary, fontSize: size * 0.26 },
        ]}>
        {Math.round(clamped)}%
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  mark: { alignItems: 'center', justifyContent: 'center' },
  markLetter: { color: colors.textInverse, fontWeight: '800', fontStyle: 'italic' },
  markFlash: { position: 'absolute' },
  lockup: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wordmark: { fontWeight: '800', letterSpacing: -0.5 },
  tagline: { fontSize: 11, fontWeight: '600', letterSpacing: 0.4, marginTop: 1 },
  ring: {
    borderWidth: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringText: { fontWeight: '800' },
});
