import React, { useEffect, useRef } from 'react';
import { Animated, PanResponder, StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { Avatar, Badge, MatchScoreBadge, VerifiedBadge } from '../ui/Badge';
import { borderRadius, colors, palette, spacing, typography } from '../../constants/theme';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { useResponsive } from '../../hooks/useResponsive';
import { Shift } from '../../types/api';
import { formatINR, formatShiftDate, formatTimeRange } from '../../utils/format';
import { Haptics } from '../../utils/haptics';
import { createShadow, USE_NATIVE_DRIVER } from '../../utils/platform';
import { CATEGORY_LABEL } from '../../utils/status';

const SWIPE_THRESHOLD = 110;

interface SwipeCardProps {
  shift: Shift;
  onSwipeLeft: () => void;
  onSwipeRight: () => void;
  onSwipeUp: () => void;
  onPress?: () => void;
}

/**
 * Discover swipe card. Animation preserved from the original deck
 * (PanResponder, rotation, LIKE/PASS/SUPER indicators, spring-back) and
 * rethemed onto theme tokens. Reduced motion: no rotation/spring physics,
 * gesture still works with a plain threshold; buttons always available.
 */
export const SwipeCard: React.FC<SwipeCardProps> = ({
  shift,
  onSwipeLeft,
  onSwipeRight,
  onSwipeUp,
  onPress,
}) => {
  const { width, height } = useResponsive();
  const reducedMotion = useReducedMotion();
  const cardWidth = Math.min(width - spacing[8], 480);
  const cardHeight = Math.min(Math.max(height * 0.52, 380), 560);

  const pan = useRef(new Animated.ValueXY()).current;
  const rotate = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(reducedMotion ? 1 : 0.97)).current;
  const callbacks = useRef({ onSwipeLeft, onSwipeRight, onSwipeUp });
  callbacks.current = { onSwipeLeft, onSwipeRight, onSwipeUp };
  const dims = useRef({ width, height, reducedMotion });
  dims.current = { width, height, reducedMotion };

  useEffect(() => {
    pan.setValue({ x: 0, y: 0 });
    rotate.setValue(0);
    if (!reducedMotion) {
      scale.setValue(0.97);
      Animated.spring(scale, {
        toValue: 1,
        friction: 8,
        tension: 40,
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start();
    }
  }, [shift.id, pan, rotate, scale, reducedMotion]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 6 || Math.abs(g.dy) > 6,
      onPanResponderMove: (_e, g) => {
        pan.setValue({ x: g.dx, y: g.dy });
        if (!dims.current.reducedMotion) {
          rotate.setValue((g.dx / (dims.current.width / 2)) * 8);
        }
      },
      onPanResponderRelease: (_e, g) => {
        const { width: w, height: h, reducedMotion: reduced } = dims.current;
        const finish = (to: { x: number; y: number }, cb: () => void) => {
          if (reduced) {
            pan.setValue({ x: 0, y: 0 });
            cb();
          } else {
            Animated.spring(pan, { toValue: to, useNativeDriver: USE_NATIVE_DRIVER }).start(cb);
          }
        };
        if (g.dx > SWIPE_THRESHOLD) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          finish({ x: w + 100, y: g.dy }, () => callbacks.current.onSwipeRight());
        } else if (g.dx < -SWIPE_THRESHOLD) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          finish({ x: -w - 100, y: g.dy }, () => callbacks.current.onSwipeLeft());
        } else if (g.dy < -80) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
          finish({ x: g.dx, y: -h - 100 }, () => callbacks.current.onSwipeUp());
        } else if (Math.abs(g.dx) < 6 && Math.abs(g.dy) < 6) {
          // Tap = open detail (button parity: "Details dekho" also exists).
          onPressRef.current?.();
        } else {
          Animated.spring(pan, {
            toValue: { x: 0, y: 0 },
            friction: 8,
            tension: 40,
            useNativeDriver: USE_NATIVE_DRIVER,
          }).start();
          Animated.spring(rotate, { toValue: 0, useNativeDriver: USE_NATIVE_DRIVER }).start();
        }
      },
    }),
  ).current;
  const onPressRef = useRef(onPress);
  onPressRef.current = onPress;

  const leftOpacity = pan.x.interpolate({
    inputRange: [-width / 2, 0, width / 2],
    outputRange: [0.9, 0, 0],
    extrapolate: 'clamp',
  });
  const rightOpacity = pan.x.interpolate({
    inputRange: [-width / 2, 0, width / 2],
    outputRange: [0, 0, 0.9],
    extrapolate: 'clamp',
  });
  const upOpacity = pan.y.interpolate({
    inputRange: [-height / 2, 0, height / 2],
    outputRange: [0.9, 0, 0],
    extrapolate: 'clamp',
  });

  const employer = shift.employer_business_name || shift.employer_name || 'Employer';
  const spotsLeft = Math.max(shift.slots - shift.slots_filled, 0);

  return (
    <Animated.View
      style={[
        styles.card,
        { width: cardWidth, minHeight: cardHeight },
        {
          transform: [
            { translateX: pan.x },
            { translateY: pan.y },
            {
              rotate: rotate.interpolate({
                inputRange: [-1, 1],
                outputRange: ['-8deg', '8deg'],
              }),
            },
            { scale },
          ],
        },
      ]}
      accessibilityLabel={`${shift.title}, ${employer}, ${formatINR(shift.pay_inr)} per shift. Like, pass ya super like ke button neeche hain.`}
      {...panResponder.panHandlers}>
      <View style={styles.topBand}>
        <Avatar name={employer} photoUrl={shift.employer_photo_url} size={56} />
        <View style={styles.topBandText}>
          <View style={styles.employerRow}>
            <Text style={styles.employer} numberOfLines={1}>
              {employer}
            </Text>
            {shift.employer_is_verified ? <VerifiedBadge /> : null}
          </View>
          <Text style={styles.category}>{CATEGORY_LABEL[shift.category]}</Text>
        </View>
        {shift.score != null ? <MatchScoreBadge score={shift.score} /> : null}
      </View>

      <View style={styles.body}>
        <Text style={styles.title}>{shift.title}</Text>
        <View style={styles.payRow}>
          <Text style={styles.pay}>{formatINR(shift.pay_inr)}</Text>
          <Text style={styles.payUnit}>per shift · employer seedha pay karega</Text>
        </View>

        <View style={styles.metaList}>
          <View style={styles.metaRow}>
            <Ionicons name="calendar-outline" size={17} color={colors.textSecondary} />
            <Text style={styles.metaText}>
              {formatShiftDate(shift.date)} · {formatTimeRange(shift.start_time, shift.end_time)}
            </Text>
          </View>
          <View style={styles.metaRow}>
            <Ionicons name="location-outline" size={17} color={colors.textSecondary} />
            <Text style={styles.metaText}>
              {shift.area}, {shift.city}
            </Text>
          </View>
          <View style={styles.metaRow}>
            <Ionicons name="people-outline" size={17} color={colors.textSecondary} />
            <Text style={styles.metaText}>
              {spotsLeft > 0
                ? `${spotsLeft} spot${spotsLeft === 1 ? '' : 's'} baki (${shift.slots_filled}/${shift.slots} bhare)`
                : 'Slots full — standby milega'}
            </Text>
          </View>
          {shift.language ? (
            <View style={styles.metaRow}>
              <Ionicons name="chatbubbles-outline" size={17} color={colors.textSecondary} />
              <Text style={styles.metaText}>Language: {shift.language}</Text>
            </View>
          ) : null}
        </View>

        {shift.description ? (
          <Text style={styles.description} numberOfLines={3}>
            {shift.description}
          </Text>
        ) : null}

        {shift.required_skills.length > 0 ? (
          <View style={styles.skillRow}>
            {shift.required_skills.slice(0, 4).map(skill => (
              <Badge key={skill} label={skill} />
            ))}
            {shift.required_skills.length > 4 ? (
              <Badge label={`+${shift.required_skills.length - 4}`} />
            ) : null}
          </View>
        ) : null}
      </View>

      <Animated.View style={[styles.indicatorLeft, { opacity: leftOpacity }]}>
        <View style={[styles.indicator, { backgroundColor: colors.error }]}>
          <Text style={styles.indicatorText}>PASS</Text>
        </View>
      </Animated.View>
      <Animated.View style={[styles.indicatorRight, { opacity: rightOpacity }]}>
        <View style={[styles.indicator, { backgroundColor: colors.successDark }]}>
          <Text style={styles.indicatorText}>LIKE</Text>
        </View>
      </Animated.View>
      <Animated.View style={[styles.indicatorUp, { opacity: upOpacity }]}>
        <View style={[styles.indicator, { backgroundColor: colors.primary }]}>
          <Text style={styles.indicatorText}>SUPER</Text>
        </View>
      </Animated.View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    ...createShadow(4, 0.1, 14, 4),
  },
  topBand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    backgroundColor: palette.primary[50],
    padding: spacing[4],
  },
  topBandText: { flex: 1, gap: 2 },
  employerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[2], flexWrap: 'wrap' },
  employer: { ...typography.subtitle, fontWeight: '600', color: colors.textPrimary },
  category: { ...typography.body, color: colors.textSecondary },
  body: { padding: spacing[5], gap: spacing[3] },
  title: { ...typography.h4, color: colors.textPrimary },
  payRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing[2], flexWrap: 'wrap' },
  pay: { fontSize: 28, fontWeight: '800', color: colors.primary },
  payUnit: { ...typography.body, color: colors.textSecondary },
  metaList: { gap: spacing[2] },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  metaText: { ...typography.body, fontSize: 15, color: colors.textPrimary, flexShrink: 1 },
  description: { ...typography.body, color: colors.textSecondary },
  skillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  indicatorLeft: { position: 'absolute', top: 84, left: 16, transform: [{ rotate: '-12deg' }], zIndex: 10 },
  indicatorRight: { position: 'absolute', top: 84, right: 16, transform: [{ rotate: '12deg' }], zIndex: 10 },
  indicatorUp: { position: 'absolute', top: 110, alignSelf: 'center', zIndex: 10 },
  indicator: {
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[2],
    borderRadius: borderRadius.full,
  },
  indicatorText: { fontSize: 16, fontWeight: '800', color: colors.textInverse, letterSpacing: 1.5 },
});
