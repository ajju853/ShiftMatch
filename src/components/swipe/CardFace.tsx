import React from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { Avatar, Badge } from '../ui/Badge';
import { colors, discover, palette, spacing, typography } from '../../constants/theme';
import { Shift } from '../../types/api';
import { formatINR, formatShiftDate, formatTimeRange } from '../../utils/format';
import { createShadow } from '../../utils/platform';
import { CATEGORY_LABEL } from '../../utils/status';
import { CategoryArt } from './CategoryArt';

/**
 * Shared Discover card face (native reanimated deck + web Animated deck):
 * immersive code-drawn category hero, employer + verified, title, pay,
 * distance/area, date/time, match %, spots left, skills. Real API fields
 * only — distance shown only when the API returns distance_km.
 */
export const CardFace: React.FC<{
  shift: Shift;
  width: number;
  height: number;
  onMenu?: () => void;
}> = ({ shift, width, height, onMenu }) => {
  const employer = shift.employer_business_name || shift.employer_name || 'Employer';
  const spotsLeft = Math.max(shift.slots - shift.slots_filled, 0);
  const heroHeight = Math.round(height * discover.heroHeightRatio);
  const distanceText =
    shift.distance_km != null
      ? `~${shift.distance_km} km · ${shift.area}, ${shift.city}`
      : `${shift.area}, ${shift.city}`;

  return (
    <View style={[styles.card, { width, height }]}>
      <CategoryArt category={shift.category} employerName={employer} height={heroHeight}>
        <View style={styles.heroTopRow}>
          {shift.score != null ? (
            <View style={styles.glassPill}>
              <Ionicons
                name={shift.score >= 85 ? 'flame' : 'sparkles'}
                size={13}
                color={shift.score >= 85 ? palette.accent[400] : palette.success[300]}
              />
              <Text style={styles.glassPillText}>
                {shift.score >= 85 ? 'Top match · ' : ''}
                {Math.round(shift.score)}% match
              </Text>
            </View>
          ) : (
            <View />
          )}
          <View style={[styles.glassPill, spotsLeft === 0 && styles.glassPillWarn]}>
            <Ionicons
              name="people"
              size={13}
              color={spotsLeft > 0 ? palette.success[300] : palette.warning[300]}
            />
            <Text style={styles.glassPillText}>
              {spotsLeft > 0 ? `${spotsLeft} spot${spotsLeft === 1 ? '' : 's'} baki` : 'Standby'}
            </Text>
          </View>
        </View>
        <View style={styles.heroScrim}>
          <Avatar name={employer} photoUrl={shift.employer_photo_url} size={52} />
          <View style={styles.heroEmployerText}>
            <View style={styles.employerRow}>
              <Text style={styles.employer} numberOfLines={1}>
                {employer}
              </Text>
              {shift.employer_is_verified ? (
                <Ionicons
                  name="shield-checkmark"
                  size={17}
                  color={palette.success[300]}
                  accessibilityLabel="Verified employer"
                />
              ) : null}
            </View>
            <Text style={styles.categoryLine}>
              {CATEGORY_LABEL[shift.category]}
              {shift.employer_is_verified ? ' · Verified employer' : ''}
            </Text>
          </View>
        </View>
      </CategoryArt>

      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>
          {shift.title}
        </Text>
        <View style={styles.payRow}>
          <Text style={styles.pay}>{formatINR(shift.pay_inr)}</Text>
          <Text style={styles.payUnit}>per shift · employer seedha pay karega</Text>
        </View>
        <View style={styles.metaList}>
          <View style={styles.metaRow}>
            <View style={styles.metaIcon}>
              <Ionicons name="calendar-outline" size={16} color={colors.primary} />
            </View>
            <Text style={styles.metaText}>
              {formatShiftDate(shift.date)} · {formatTimeRange(shift.start_time, shift.end_time)}
            </Text>
          </View>
          <View style={styles.metaRow}>
            <View style={styles.metaIcon}>
              <Ionicons name="location-outline" size={16} color={colors.primary} />
            </View>
            <Text style={styles.metaText}>{distanceText}</Text>
          </View>
          {shift.language ? (
            <View style={styles.metaRow}>
              <View style={styles.metaIcon}>
                <Ionicons name="chatbubbles-outline" size={16} color={colors.primary} />
              </View>
              <Text style={styles.metaText}>Language: {shift.language}</Text>
            </View>
          ) : null}
        </View>
        {shift.description ? (
          <Text style={styles.description} numberOfLines={height < 480 ? 1 : 2}>
            {shift.description}
          </Text>
        ) : null}
        {shift.required_skills.length > 0 ? (
          <View style={styles.skillRow}>
            {shift.required_skills.slice(0, 4).map(skill => (
              <Badge key={skill} label={skill} tone="primary" />
            ))}
            {shift.required_skills.length > 4 ? (
              <Badge label={`+${shift.required_skills.length - 4}`} />
            ) : null}
          </View>
        ) : null}
      </View>
      {onMenu ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${employer} ke liye aur options — report ya block`}
          onPress={onMenu}
          hitSlop={6}
          style={({ pressed }) => [styles.menuButton, pressed && styles.pressed]}>
          <Ionicons name="ellipsis-horizontal" size={20} color={colors.textPrimary} />
        </Pressable>
      ) : null}
    </View>
  );
};

/** LIKE / PASS / SUPER LIKE stamp; style carries animated opacity/scale. */
export const SwipeStamp: React.FC<{
  kind: 'like' | 'pass' | 'super';
  style: StyleProp<ViewStyle>;
  // RN Animated.View (web) or reanimated Animated.View (native).
  AnimatedView: React.ElementType;
}> = ({ kind, style, AnimatedView }) => {
  const tone = discover.stamp[kind];
  const label = kind === 'like' ? 'LIKE' : kind === 'pass' ? 'PASS' : 'SUPER LIKE';
  const position =
    kind === 'like' ? styles.stampLike : kind === 'pass' ? styles.stampPass : styles.stampSuper;
  return (
    <AnimatedView
      style={[
        styles.stamp,
        position,
        { borderColor: tone.border, backgroundColor: tone.bg },
        style,
      ]}
      pointerEvents="none">
      <Text style={[styles.stampText, { color: tone.fg }]}>{label}</Text>
    </AnimatedView>
  );
};

export const cardA11yLabel = (shift: Shift): string => {
  const employer = shift.employer_business_name || shift.employer_name || 'Employer';
  const distanceText =
    shift.distance_km != null
      ? `~${shift.distance_km} km · ${shift.area}, ${shift.city}`
      : `${shift.area}, ${shift.city}`;
  return `${shift.title}, ${employer}${shift.employer_is_verified ? ', verified employer' : ''}, ${formatINR(shift.pay_inr)} per shift, ${formatShiftDate(shift.date)}, ${distanceText}${shift.score != null ? `, ${Math.round(shift.score)} percent match` : ''}. Neeche Pass, Super like aur Apply button hain.`;
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: discover.cardRadius,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(15,42,92,0.10)',
    ...createShadow(18, 0.22, 36, 12),
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: spacing[4],
    paddingRight: 64,
  },
  glassPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: discover.glassPill,
    borderRadius: 999,
    paddingHorizontal: spacing[3],
    paddingVertical: 6,
  },
  glassPillWarn: { backgroundColor: palette.warning[50] },
  glassPillText: { fontSize: 12.5, fontWeight: '700', color: colors.textPrimary },
  heroScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    paddingHorizontal: spacing[5],
    paddingTop: spacing[8],
    paddingBottom: spacing[4],
    backgroundColor: discover.scrim,
  },
  heroEmployerText: { flex: 1, gap: 1 },
  employerRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  employer: { fontSize: 19, fontWeight: '800', color: colors.textInverse, flexShrink: 1 },
  categoryLine: { ...typography.body, color: 'rgba(255,255,255,0.88)', fontWeight: '600' },
  body: {
    flex: 1,
    paddingHorizontal: spacing[5],
    paddingTop: spacing[3],
    paddingBottom: spacing[3],
    gap: 6,
  },
  title: { ...typography.cardTitle, color: colors.textPrimary },
  payRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing[2], flexWrap: 'wrap' },
  pay: { fontSize: 30, fontWeight: '800', letterSpacing: -0.6, color: colors.primary },
  payUnit: { ...typography.body, color: colors.textSecondary, fontWeight: '600' },
  metaList: { gap: 7, marginTop: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  metaIcon: {
    width: 26,
    height: 26,
    borderRadius: 10,
    backgroundColor: palette.primary[50],
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaText: { fontSize: 15, fontWeight: '600', color: colors.textPrimary, flexShrink: 1 },
  description: { ...typography.body, color: colors.textSecondary },
  skillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2], marginTop: 2 },
  stamp: {
    position: 'absolute',
    borderWidth: 3.5,
    borderRadius: 12,
    paddingHorizontal: spacing[4],
    paddingVertical: 6,
    zIndex: 20,
  },
  stampLike: { top: spacing[14], left: spacing[4] },
  stampPass: { top: spacing[14], right: spacing[4] },
  stampSuper: { bottom: spacing[16], alignSelf: 'center' },
  stampText: { fontSize: 26, fontWeight: '800', letterSpacing: 2 },
  menuButton: {
    position: 'absolute',
    top: spacing[3],
    right: spacing[3],
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: discover.glassPill,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 30,
    ...createShadow(4, 0.18, 12, 4),
  },
  pressed: { opacity: 0.8 },
});
