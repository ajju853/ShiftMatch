import React, { useEffect, useRef } from 'react';
import { Animated, Modal, Platform, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { Avatar } from '../ui/Badge';
import { Button } from '../ui/Button';
import { borderRadius, colors, palette, spacing, typography } from '../../constants/theme';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { createShadow, USE_NATIVE_DRIVER } from '../../utils/platform';

export interface MatchCelebrationProps {
  visible: boolean;
  /** e.g. "Match ho gaya!" */
  title: string;
  subtitle: string;
  leftName: string;
  leftPhotoUrl?: string | null;
  rightName: string;
  rightPhotoUrl?: string | null;
  shiftTitle: string;
  shiftMeta: string;
  primaryLabel: string;
  onPrimary: () => void;
  secondaryLabel: string;
  onSecondary: () => void;
}

const CONFETTI = [
  { left: '8%', top: '12%', color: palette.accent[400], size: 10, rotate: '24deg' },
  { left: '18%', top: '22%', color: palette.secondary[300], size: 8, rotate: '-18deg' },
  { left: '84%', top: '14%', color: palette.success[300], size: 10, rotate: '40deg' },
  { left: '74%', top: '26%', color: palette.accent[300], size: 7, rotate: '12deg' },
  { left: '12%', top: '38%', color: palette.primary[300], size: 7, rotate: '-30deg' },
  { left: '90%', top: '40%', color: palette.accent[400], size: 8, rotate: '18deg' },
  { left: '26%', top: '8%', color: palette.success[300], size: 7, rotate: '52deg' },
  { left: '64%', top: '7%', color: palette.secondary[300], size: 9, rotate: '-24deg' },
] as const;

/**
 * Full-screen match celebration (accept/matched only — never for a pending
 * application, match ≠ booking copy stays honest in the subtitle).
 * Code-drawn confetti + overlapping avatars/initials, shift summary,
 * Chat / Keep discovering actions. Reduced motion: fade only.
 */
export const MatchCelebration: React.FC<MatchCelebrationProps> = props => {
  const reducedMotion = useReducedMotion();
  const scale = useRef(new Animated.Value(reducedMotion ? 1 : 0.86)).current;
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!props.visible) {
      return;
    }
    fade.setValue(0);
    scale.setValue(reducedMotion ? 1 : 0.86);
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 240, useNativeDriver: USE_NATIVE_DRIVER }),
      reducedMotion
        ? Animated.timing(scale, { toValue: 1, duration: 1, useNativeDriver: USE_NATIVE_DRIVER })
        : Animated.spring(scale, { toValue: 1, friction: 6, tension: 70, useNativeDriver: USE_NATIVE_DRIVER }),
    ]).start();
  }, [props.visible, reducedMotion, fade, scale]);

  const gradient =
    Platform.OS === 'web'
      ? ({
          backgroundImage: `linear-gradient(160deg, ${palette.navy[950]} 0%, ${palette.navy[800]} 52%, ${palette.primary[700]} 115%)`,
        } as ViewStyle)
      : null;

  return (
    <Modal visible={props.visible} transparent animationType="fade" onRequestClose={props.onSecondary}>
      <View style={[styles.root, gradient]} accessibilityViewIsModal accessibilityLabel={props.title}>
        {CONFETTI.map((c, i) => (
          <View
            key={i}
            accessibilityElementsHidden
            style={[
              styles.confetti,
              {
                left: c.left as unknown as number,
                top: c.top as unknown as number,
                width: c.size,
                height: c.size * 0.55,
                backgroundColor: c.color,
                transform: [{ rotate: c.rotate }],
              },
            ]}
          />
        ))}
        <Animated.View style={[styles.content, { opacity: fade, transform: [{ scale }] }]}>
          <View style={styles.heartBadge}>
            <Ionicons name="heart" size={26} color={colors.textInverse} />
          </View>
          <Text style={styles.title} accessibilityRole="header">
            {props.title}
          </Text>
          <Text style={styles.subtitle}>{props.subtitle}</Text>

          <View style={styles.avatars}>
            <View style={[styles.avatarRing, styles.avatarLeft]}>
              <Avatar name={props.leftName} photoUrl={props.leftPhotoUrl} size={92} />
            </View>
            <View style={styles.linkBadge}>
              <Ionicons name="flash" size={20} color={palette.navy[900]} />
            </View>
            <View style={[styles.avatarRing, styles.avatarRight]}>
              <Avatar name={props.rightName} photoUrl={props.rightPhotoUrl} size={92} />
            </View>
          </View>
          <Text style={styles.names} numberOfLines={1}>
            {props.leftName} × {props.rightName}
          </Text>

          <View style={styles.summaryCard}>
            <Text style={styles.summaryTitle} numberOfLines={2}>
              {props.shiftTitle}
            </Text>
            <Text style={styles.summaryMeta}>{props.shiftMeta}</Text>
          </View>

          <View style={styles.actions}>
            <Button label={props.primaryLabel} icon="chatbubbles" onPress={props.onPrimary} style={styles.actionButton} />
            <Button
              label={props.secondaryLabel}
              variant="secondary"
              onPress={props.onSecondary}
              style={styles.actionButton}
            />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.navy[900],
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing[6],
  },
  confetti: { position: 'absolute', borderRadius: 2, opacity: 0.9 },
  content: { width: '100%', maxWidth: 440, alignItems: 'center' },
  heartBadge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: palette.success[600],
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing[4],
    ...createShadow(10, 0.35, 24, 8),
  },
  title: { ...typography.display, color: colors.textInverse, textAlign: 'center' },
  subtitle: {
    ...typography.body,
    fontSize: 15.5,
    color: 'rgba(255,255,255,0.88)',
    textAlign: 'center',
    marginTop: spacing[2],
    maxWidth: 380,
  },
  avatars: { flexDirection: 'row', alignItems: 'center', marginTop: spacing[8] },
  avatarRing: {
    borderWidth: 4,
    borderColor: colors.surface,
    borderRadius: 999,
    ...createShadow(12, 0.35, 28, 10),
  },
  avatarLeft: { transform: [{ rotate: '-5deg' }], zIndex: 1 },
  avatarRight: { transform: [{ rotate: '5deg' }], marginLeft: -22 },
  linkBadge: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: palette.accent[400],
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -14,
    zIndex: 2,
    borderWidth: 3,
    borderColor: colors.surface,
  },
  names: {
    ...typography.subtitle,
    fontWeight: '700',
    color: colors.textInverse,
    marginTop: spacing[4],
    maxWidth: '100%',
  },
  summaryCard: {
    width: '100%',
    backgroundColor: colors.surface,
    borderRadius: borderRadius['2xl'],
    padding: spacing[5],
    marginTop: spacing[6],
    alignItems: 'center',
    gap: 4,
    ...createShadow(14, 0.3, 32, 10),
  },
  summaryTitle: { ...typography.h5, color: colors.textPrimary, textAlign: 'center' },
  summaryMeta: { ...typography.body, color: colors.textSecondary, textAlign: 'center' },
  actions: { width: '100%', gap: spacing[3], marginTop: spacing[6] },
  actionButton: { width: '100%' },
});
