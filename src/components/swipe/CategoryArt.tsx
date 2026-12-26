import React from 'react';
import { Platform, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { discover } from '../../constants/theme';
import { ShiftCategory } from '../../types/api';
import { initialsOf } from '../../utils/format';

/**
 * Code-drawn category hero art — no stock photos, no external assets.
 * Web gets a real CSS gradient; native layers translucent shapes over the
 * deep tone (same composition): glow orbs, diagonal light bands, dot grid,
 * oversized category icon watermark and employer monogram.
 */
export const CategoryArt: React.FC<{
  category: ShiftCategory;
  employerName: string;
  height: number;
  children?: React.ReactNode;
}> = ({ category, employerName, height, children }) => {
  const art = discover.categoryArt[category];
  const gradient =
    Platform.OS === 'web'
      ? ({
          backgroundImage: `linear-gradient(135deg, ${art.deep} 0%, ${art.vivid} 58%, ${art.glow} 130%)`,
        } as ViewStyle)
      : null;
  return (
    <View style={[styles.root, { height, backgroundColor: art.deep }, gradient]}>
      {/* glow orbs */}
      <View style={[styles.orb, styles.orbA, { backgroundColor: art.glow }]} />
      <View style={[styles.orb, styles.orbB, { backgroundColor: art.vivid }]} />
      <View style={[styles.orb, styles.orbC, { backgroundColor: art.glow }]} />
      {/* diagonal light bands */}
      <View style={[styles.band, styles.bandA]} />
      <View style={[styles.band, styles.bandB]} />
      {/* dot grid */}
      <View style={styles.dotGrid} accessibilityElementsHidden>
        {Array.from({ length: 24 }).map((_, i) => (
          <View key={i} style={styles.dot} />
        ))}
      </View>
      {/* oversized watermark icon + monogram */}
      <View style={styles.watermark} accessibilityElementsHidden>
        <Ionicons name={art.icon} size={height * 0.92} color="rgba(255,255,255,0.16)" />
      </View>
      <Text style={styles.monogram} accessibilityElementsHidden>
        {initialsOf(employerName)}
      </Text>
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { overflow: 'hidden', width: '100%' },
  orb: { position: 'absolute', borderRadius: 999 },
  orbA: { width: 260, height: 260, right: -70, top: -110, opacity: 0.35 },
  orbB: { width: 190, height: 190, left: -60, bottom: -90, opacity: 0.5 },
  orbC: { width: 90, height: 90, right: 70, bottom: 18, opacity: 0.28 },
  band: {
    position: 'absolute',
    height: 46,
    width: '150%',
    left: '-25%',
    backgroundColor: 'rgba(255,255,255,0.07)',
    transform: [{ rotate: '-18deg' }],
  },
  bandA: { top: '18%' },
  bandB: { top: '52%', height: 22, backgroundColor: 'rgba(255,255,255,0.05)' },
  dotGrid: {
    position: 'absolute',
    left: 18,
    top: 16,
    width: 96,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    opacity: 0.5,
  },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.55)' },
  watermark: { position: 'absolute', right: -18, bottom: -26 },
  monogram: {
    position: 'absolute',
    left: 14,
    bottom: -18,
    fontSize: 96,
    fontWeight: '800',
    letterSpacing: -4,
    color: 'rgba(255,255,255,0.14)',
  },
});
