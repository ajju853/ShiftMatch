import React from 'react';
import { Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { borderRadius, colors, palette, spacing, typography } from '../../constants/theme';
import { createShadow } from '../../utils/platform';

interface KpiCardProps {
  label: string;
  value: string;
  icon: string;
  hint?: string;
  onPress?: () => void;
  style?: ViewStyle;
}

/**
 * KPI card: one number, one label, optional honest hint (no invented trend
 * deltas — a delta is shown only when the caller has real comparison data).
 * Number is the hero; icon is quiet (premium SaaS pattern).
 */
export const KpiCard: React.FC<KpiCardProps> = ({ label, value, icon, hint, onPress, style }) => {
  const content = (
    <View style={[styles.kpi, style]}>
      <View style={styles.kpiTop}>
        <Text style={styles.kpiLabel} numberOfLines={2}>
          {label}
        </Text>
        <View style={styles.kpiIcon}>
          <Ionicons name={icon} size={16} color={colors.primary} />
        </View>
      </View>
      <Text style={styles.kpiValue} numberOfLines={1}>
        {value}
      </Text>
      {hint ? (
        <Text style={styles.kpiHint} numberOfLines={2}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
  if (!onPress) {
    return content;
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}. ${hint ?? ''}`}
      onPress={onPress}
      style={({ pressed }) => [styles.kpiPressable, pressed && styles.pressed]}>
      {content}
    </Pressable>
  );
};

export interface BarDatum {
  label: string;
  value: number;
}

/**
 * Real-data bar chart (no chart library). Every bar is a labelled value;
 * the same numbers are available to screen readers via the container label.
 */
export const BarChart: React.FC<{
  title: string;
  data: BarDatum[];
  valueSuffix?: string;
  emptyMessage: string;
}> = ({ title, data, valueSuffix = '', emptyMessage }) => {
  const max = Math.max(...data.map(d => d.value), 0);
  return (
    <View
      style={styles.chartCard}
      accessibilityLabel={`${title}. ${data.map(d => `${d.label}: ${d.value}${valueSuffix}`).join(', ')}`}>
      <Text style={styles.chartTitle} accessibilityRole="header">
        {title}
      </Text>
      {max === 0 ? (
        <Text style={styles.chartEmpty}>{emptyMessage}</Text>
      ) : (
        <View style={styles.bars}>
          {data.map(d => (
            <View key={d.label} style={styles.barColumn}>
              <Text style={styles.barValue}>
                {d.value}
                {valueSuffix}
              </Text>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    { height: `${Math.max(4, (d.value / max) * 100)}%` as unknown as number },
                  ]}
                />
              </View>
              <Text style={styles.barLabel} numberOfLines={1}>
                {d.label}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  kpi: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing[4],
    gap: 2,
    minWidth: 150,
    ...createShadow(1, 0.04, 4, 1),
  },
  kpiPressable: { flex: 1, minWidth: 150 },
  kpiTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing[2] },
  kpiLabel: {
    ...typography.bodySmall,
    fontWeight: '600',
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    flexShrink: 1,
  },
  kpiIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: palette.primary[50],
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiValue: { fontSize: 28, fontWeight: '800', color: colors.textPrimary, letterSpacing: -0.5 },
  kpiHint: { ...typography.bodySmall, color: colors.textTertiary },
  pressed: { opacity: 0.85 },
  chartCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing[4],
    ...createShadow(1, 0.04, 4, 1),
  },
  chartTitle: { ...typography.h5, fontSize: 16, color: colors.textPrimary, marginBottom: spacing[4] },
  chartEmpty: { ...typography.body, color: colors.textSecondary, paddingVertical: spacing[4] },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing[3], height: 168 },
  barColumn: { flex: 1, alignItems: 'center', gap: 6, height: '100%', justifyContent: 'flex-end' },
  barValue: { ...typography.bodySmall, fontWeight: '700', color: colors.textPrimary },
  barTrack: {
    width: '100%',
    maxWidth: 44,
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: colors.surfaceAlt,
    borderRadius: 6,
    overflow: 'hidden',
  },
  barFill: { width: '100%', backgroundColor: colors.primary, borderRadius: 6 },
  barLabel: { ...typography.bodySmall, color: colors.textSecondary },
});
