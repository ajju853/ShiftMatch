import React, { forwardRef, useEffect, useImperativeHandle } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { colors, discover, spacing } from '../../constants/theme';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { Shift, SwipeAction } from '../../types/api';
import { Haptics } from '../../utils/haptics';
import { createShadow } from '../../utils/platform';
import { cardA11yLabel, CardFace, SwipeStamp } from './CardFace';
import { decideSwipe, dragProgress, rotationDeg, stackTransform, stampOpacity } from './swipeLogic';

export interface SwipeCardHandle {
  /** Programmatic fling (action buttons / keyboard). Calls onSwipe after exit. */
  fling: (action: SwipeAction) => void;
  /** Spring back to centre (API failure after a committed gesture). */
  reset: () => void;
}

interface SwipeCardProps {
  shift: Shift;
  width: number;
  height: number;
  /** 0 = top card (interactive), 1–2 = peeking stack cards. */
  depth: number;
  /** Shared 0..1 top-card drag progress, drives stack peek scale-up. */
  progress: SharedValue<number>;
  onSwipe: (action: SwipeAction) => void;
  onPress?: () => void;
  onMenu?: () => void;
}

/**
 * Native Discover card: gesture-handler Pan + reanimated springs — rotation,
 * LIKE/PASS/SUPER LIKE stamps, velocity fling, spring snap-back, stack peek.
 * Web uses SwipeDeck.web (Animated/PanResponder, same physics logic) because
 * react-native-reanimated 3.19 crashes under this repo's webpack web build
 * (useSharedValue undefined — verified in headless Chrome 2026-12-26).
 * Reduced motion: no rotation, short fade exit.
 */
export const SwipeCard = forwardRef<SwipeCardHandle, SwipeCardProps>(
  ({ shift, width, height, depth, progress, onSwipe, onPress, onMenu }, ref) => {
    const reducedMotion = useReducedMotion();
    const tx = useSharedValue(0);
    const ty = useSharedValue(0);
    const opacity = useSharedValue(1);
    const entrance = useSharedValue(reducedMotion ? 1 : 0.96);
    const isTop = depth === 0;

    useEffect(() => {
      if (isTop && !reducedMotion) {
        entrance.value = withSpring(1, { damping: 18, stiffness: 220 });
      } else {
        entrance.value = 1;
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isTop, shift.id]);

    const commit = (action: SwipeAction) => {
      if (action === 'like') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else if (action === 'super_like') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      } else {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
      onSwipe(action);
    };

    const fling = (action: SwipeAction) => {
      'worklet';
      if (reducedMotion) {
        opacity.value = withTiming(0, { duration: 140 }, finished => {
          if (finished) {
            runOnJS(commit)(action);
          }
        });
        return;
      }
      const targetX = action === 'like' ? width * 1.45 : action === 'pass' ? -width * 1.45 : 0;
      const targetY = action === 'super_like' ? -height * 1.25 : ty.value * 0.6;
      tx.value = withTiming(targetX, { duration: 280 });
      ty.value = withTiming(targetY, { duration: 280 }, finished => {
        if (finished) {
          runOnJS(commit)(action);
        }
      });
    };

    useImperativeHandle(ref, () => ({
      fling: (action: SwipeAction) => fling(action),
      reset: () => {
        tx.value = withSpring(0, { damping: 20, stiffness: 260 });
        ty.value = withSpring(0, { damping: 20, stiffness: 260 });
        opacity.value = withTiming(1, { duration: 160 });
        progress.value = withSpring(0, { damping: 20, stiffness: 260 });
      },
    }));

    const pan = Gesture.Pan()
      .enabled(isTop)
      .activeOffsetX([-12, 12])
      .activeOffsetY([-12, 12])
      .onUpdate(event => {
        tx.value = event.translationX;
        ty.value = event.translationY;
        progress.value = dragProgress(event.translationX, event.translationY);
      })
      .onEnd(event => {
        const action = decideSwipe(
          event.translationX,
          event.translationY,
          event.velocityX,
          event.velocityY,
        );
        if (action) {
          fling(action);
        } else {
          tx.value = withSpring(0, { damping: 17, stiffness: 240, velocity: event.velocityX / 60 });
          ty.value = withSpring(0, { damping: 17, stiffness: 240, velocity: event.velocityY / 60 });
          progress.value = withSpring(0, { damping: 17, stiffness: 240 });
        }
      });

    const tap = Gesture.Tap()
      .enabled(isTop && !!onPress)
      .maxDistance(10)
      .onEnd((_event, success) => {
        if (success && onPress) {
          runOnJS(onPress)();
        }
      });

    const cardStyle = useAnimatedStyle(() => {
      if (!isTop) {
        const t = stackTransform(depth, progress.value);
        return {
          transform: [{ scale: t.scale }, { translateY: t.translateY }],
          opacity: t.opacity,
        };
      }
      return {
        transform: [
          { translateX: tx.value },
          { translateY: ty.value },
          { rotate: `${reducedMotion ? 0 : rotationDeg(tx.value, width)}deg` },
          { scale: entrance.value },
        ],
        opacity: opacity.value,
      };
    });

    const likeStamp = useAnimatedStyle(() => ({
      opacity: isTop ? stampOpacity('like', tx.value, ty.value) : 0,
      transform: [
        { rotate: '-12deg' },
        {
          scale: interpolate(
            stampOpacity('like', tx.value, ty.value),
            [0, 1],
            [0.7, 1],
            Extrapolation.CLAMP,
          ),
        },
      ],
    }));
    const passStamp = useAnimatedStyle(() => ({
      opacity: isTop ? stampOpacity('pass', tx.value, ty.value) : 0,
      transform: [
        { rotate: '12deg' },
        {
          scale: interpolate(
            stampOpacity('pass', tx.value, ty.value),
            [0, 1],
            [0.7, 1],
            Extrapolation.CLAMP,
          ),
        },
      ],
    }));
    const superStamp = useAnimatedStyle(() => ({
      opacity: isTop ? stampOpacity('super_like', tx.value, ty.value) : 0,
      transform: [
        {
          scale: interpolate(
            stampOpacity('super_like', tx.value, ty.value),
            [0, 1],
            [0.7, 1],
            Extrapolation.CLAMP,
          ),
        },
      ],
    }));

    const employer = shift.employer_business_name || shift.employer_name || 'Employer';
    const content = (
      <>
        <CardFace shift={shift} width={width} height={height} />
        <SwipeStamp kind="like" style={likeStamp} AnimatedView={Animated.View} />
        <SwipeStamp kind="pass" style={passStamp} AnimatedView={Animated.View} />
        <SwipeStamp kind="super" style={superStamp} AnimatedView={Animated.View} />
      </>
    );

    return (
      <Animated.View
        style={[styles.outer, { width, height, zIndex: 10 - depth }, cardStyle]}
        pointerEvents={isTop ? 'auto' : 'none'}
        accessible={isTop}
        accessibilityLabel={cardA11yLabel(shift)}
        accessibilityActions={[
          { name: 'like', label: 'Apply karo (like)' },
          { name: 'pass', label: 'Pass karo' },
          { name: 'super_like', label: 'Super like karo' },
          { name: 'detail', label: 'Details dekho' },
        ]}
        onAccessibilityAction={event => {
          const name = event.nativeEvent.actionName;
          if (name === 'detail') {
            onPress?.();
          } else if (name === 'like' || name === 'pass' || name === 'super_like') {
            fling(name);
          }
        }}>
        {isTop ? <GestureDetector gesture={Gesture.Race(pan, tap)}>{content}</GestureDetector> : content}
        {isTop && onMenu ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${employer} ke liye aur options — report ya block`}
            onPress={onMenu}
            hitSlop={6}
            style={({ pressed }) => [styles.menuButton, pressed && styles.pressed]}>
            <Ionicons name="ellipsis-horizontal" size={20} color={colors.textPrimary} />
          </Pressable>
        ) : null}
      </Animated.View>
    );
  },
);

const styles = StyleSheet.create({
  outer: { position: 'absolute', top: 0, alignSelf: 'center' },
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
