import React, { useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, Dimensions, Animated, PanResponder,
} from 'react-native';
import { PREMIUM_COLORS, USE_NATIVE_DRIVER, createShadow } from '../../constants/premium';
import { Haptics } from '../../utils/haptics';
import { Shift } from '../../types/api';

const { width, height } = Dimensions.get('window');
const SWIPE_THRESHOLD = 120;
const ROTATION_FACTOR = 8;

interface PremiumSwipeCardProps {
  shift: Shift;
  onSwipeLeft: () => void;
  onSwipeRight: () => void;
  onSwipeUp: () => void;
}

export const PremiumSwipeCard: React.FC<PremiumSwipeCardProps> = ({
  shift, onSwipeLeft, onSwipeRight, onSwipeUp,
}) => {
  const pan = useRef(new Animated.ValueXY()).current;
  const rotate = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.95)).current;

  useEffect(() => {
    Animated.spring(scale, { toValue: 1, friction: 8, tension: 40, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [scale]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderMove: (_, g) => {
        pan.setValue({ x: g.dx, y: g.dy });
        rotate.setValue((g.dx / (width / 2)) * ROTATION_FACTOR);
      },
      onPanResponderRelease: (_, g) => {
        if (g.dx > SWIPE_THRESHOLD) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          Animated.spring(pan, { toValue: { x: width + 100, y: g.dy }, useNativeDriver: USE_NATIVE_DRIVER }).start(onSwipeRight);
        } else if (g.dx < -SWIPE_THRESHOLD) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          Animated.spring(pan, { toValue: { x: -width - 100, y: g.dy }, useNativeDriver: USE_NATIVE_DRIVER }).start(onSwipeLeft);
        } else if (g.dy < -80) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
          Animated.spring(pan, { toValue: { x: g.dx, y: -height - 100 }, useNativeDriver: USE_NATIVE_DRIVER }).start(onSwipeUp);
        } else {
          Animated.spring(pan, { toValue: { x: 0, y: 0 }, friction: 8, tension: 40, useNativeDriver: USE_NATIVE_DRIVER }).start();
          Animated.spring(rotate, { toValue: 0, useNativeDriver: USE_NATIVE_DRIVER }).start();
        }
      },
    }),
  ).current;

  const leftOpacity = pan.x.interpolate({
    inputRange: [-width / 2, 0, width / 2], outputRange: [0.8, 0, 0], extrapolate: 'clamp',
  });
  const rightOpacity = pan.x.interpolate({
    inputRange: [-width / 2, 0, width / 2], outputRange: [0, 0, 0.8], extrapolate: 'clamp',
  });
  const upOpacity = pan.y.interpolate({
    inputRange: [-height / 2, 0, height / 2], outputRange: [0.8, 0, 0], extrapolate: 'clamp',
  });

  const cardStyle = {
    transform: [
      { translateX: pan.x }, { translateY: pan.y },
      { rotate: rotate.interpolate({ inputRange: [-1, 1], outputRange: ['-8deg', '8deg'] }) },
      { scale },
    ],
  };

  return (
    <Animated.View style={[styles.card, cardStyle]} {...panResponder.panHandlers}>
      <View style={styles.cardImage} />

      <View style={styles.content}>
        <View style={styles.badgesRow}>
          {shift.score !== null && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{Math.round(shift.score)}% match</Text>
            </View>
          )}
          <View style={styles.badge}>
            <Text style={styles.badgeText}>📍 {shift.area}, {shift.city}</Text>
          </View>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>
              {Math.max(shift.slots - shift.slots_filled, 0)} spots left
            </Text>
          </View>
        </View>

        <Text style={styles.title}>{shift.title}</Text>
        <Text style={styles.employer}>
          {shift.employer_business_name || 'Employer'}
        </Text>

        <View style={styles.priceRow}>
          <Text style={styles.priceValue}>₹{shift.pay_inr.toLocaleString('en-IN')}</Text>
          <Text style={styles.priceUnit}>/ shift</Text>
        </View>

        <Text style={styles.timeText}>
          🕐 {new Date(`${shift.date}T${shift.start_time}`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
          {' · '}{shift.start_time.slice(0, 5)}–{shift.end_time.slice(0, 5)}
        </Text>

        <View style={styles.skillsRow}>
          {shift.required_skills.slice(0, 3).map((skill: string, i: number) => (
            <View key={i} style={styles.skill}><Text style={styles.skillText}>{skill}</Text></View>
          ))}
          {shift.required_skills.length > 3 && (
            <View style={styles.skill}><Text style={styles.skillText}>+{shift.required_skills.length - 3}</Text></View>
          )}
        </View>
      </View>

      <Animated.View style={[styles.indicatorLeft, { opacity: leftOpacity }]}>
        <View style={[styles.indicator, { backgroundColor: '#EF4444' }]}>
          <Text style={styles.indicatorText}>NOPE</Text>
        </View>
      </Animated.View>

      <Animated.View style={[styles.indicatorRight, { opacity: rightOpacity }]}>
        <View style={[styles.indicator, { backgroundColor: PREMIUM_COLORS.secondary }]}>
          <Text style={styles.indicatorText}>LIKE</Text>
        </View>
      </Animated.View>

      <Animated.View style={[styles.indicatorUp, { opacity: upOpacity }]}>
        <View style={[styles.indicator, { backgroundColor: PREMIUM_COLORS.primary }]}>
          <Text style={styles.indicatorText}>SUPER</Text>
        </View>
      </Animated.View>
    </Animated.View>
  );
};

const CARD_W = width - 32;
const CARD_H = height * 0.7;

const styles = StyleSheet.create({
  card: {
    position: 'absolute', width: CARD_W, height: CARD_H,
    borderRadius: 16, overflow: 'hidden', backgroundColor: '#FFFFFF',
    ...createShadow(4, 0.1, 8, 4),
  },
  cardImage: {
    position: 'absolute', top: 0, left: 0, right: 0, height: '50%',
    backgroundColor: '#E2E8F0',
  },
  content: {
    position: 'absolute', bottom: 0, left: 0, right: 0, height: '50%',
    backgroundColor: '#FFFFFF', padding: 20,
    borderTopLeftRadius: 16, borderTopRightRadius: 16,
  },
  badgesRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  badge: { backgroundColor: PREMIUM_COLORS.backgroundTertiary, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  badgeText: { fontSize: 12, fontWeight: '600', color: PREMIUM_COLORS.textSecondary },
  title: { fontSize: 22, fontWeight: '700', color: PREMIUM_COLORS.textPrimary, marginBottom: 2 },
  employer: { fontSize: 14, fontWeight: '500', color: PREMIUM_COLORS.textSecondary, marginBottom: 8 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', marginBottom: 4 },
  priceValue: { fontSize: 24, fontWeight: '800', color: PREMIUM_COLORS.primary },
  priceUnit: { fontSize: 14, fontWeight: '500', color: PREMIUM_COLORS.textTertiary, marginLeft: 4 },
  timeText: { fontSize: 13, fontWeight: '500', color: PREMIUM_COLORS.textTertiary, marginBottom: 10 },
  skillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  skill: { backgroundColor: PREMIUM_COLORS.backgroundTertiary, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  skillText: { fontSize: 11, fontWeight: '500', color: PREMIUM_COLORS.textSecondary },
  indicatorLeft: { position: 'absolute', top: 40, left: 20, transform: [{ rotate: '-15deg' }], zIndex: 10 },
  indicatorRight: { position: 'absolute', top: 40, right: 20, transform: [{ rotate: '15deg' }], zIndex: 10 },
  indicatorUp: { position: 'absolute', top: 80, alignSelf: 'center', zIndex: 10 },
  indicator: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 40, borderWidth: 2, borderColor: 'rgba(255,255,255,0.4)' },
  indicatorText: { fontSize: 18, fontWeight: '800', color: '#FFFFFF', letterSpacing: 2 },
});
