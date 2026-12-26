import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { Animated, PanResponder, StyleSheet } from 'react-native';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { Shift, SwipeAction } from '../../types/api';
import { Haptics } from '../../utils/haptics';
import { USE_NATIVE_DRIVER } from '../../utils/platform';
import { cardA11yLabel, CardFace, SwipeStamp } from './CardFace';
import { SwipeDeckHandle, SwipeDeckProps } from './SwipeDeck';
import { decideSwipe, dragProgress, stackTransform, SWIPE } from './swipeLogic';

export type { SwipeDeckHandle, SwipeDeckProps };

/**
 * Web deck: RN Animated + PanResponder with the SAME physics decisions
 * (swipeLogic thresholds/velocity/stamps/stack) as the native
 * reanimated/gesture-handler deck. Needed because react-native-reanimated
 * 3.19 crashes under this repo's webpack build (useSharedValue undefined,
 * verified headless Chrome 2026-12-26, both module and src entries).
 * Drag follows the pointer, rotation + stamps track offset, velocity fling
 * commits, otherwise spring snap-back. Reduced motion: fade exit, no rotate.
 */
const WebSwipeCard = forwardRef<
  SwipeDeckHandle,
  {
    shift: Shift;
    width: number;
    height: number;
    depth: number;
    progress: Animated.Value;
    onSwipe: (action: SwipeAction) => void;
    onPress: () => void;
    onMenu: () => void;
  }
>(({ shift, width, height, depth, progress, onSwipe, onPress, onMenu }, ref) => {
  const reducedMotion = useReducedMotion();
  const isTop = depth === 0;
  const pan = useRef(new Animated.ValueXY()).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const entrance = useRef(new Animated.Value(reducedMotion ? 1 : 0.96)).current;
  const callbacks = useRef({ onSwipe, onPress });
  callbacks.current = { onSwipe, onPress };
  const dims = useRef({ width, height, reducedMotion });
  dims.current = { width, height, reducedMotion };

  useEffect(() => {
    pan.setValue({ x: 0, y: 0 });
    opacity.setValue(1);
    if (isTop && !reducedMotion) {
      entrance.setValue(0.96);
      Animated.spring(entrance, {
        toValue: 1,
        friction: 7,
        tension: 90,
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start();
    } else {
      entrance.setValue(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shift.id, isTop]);

  const commit = (action: SwipeAction) => {
    if (action === 'like') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else if (action === 'super_like') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    callbacks.current.onSwipe(action);
  };

  const fling = (action: SwipeAction) => {
    const { width: w, height: h, reducedMotion: reduced } = dims.current;
    if (reduced) {
      Animated.timing(opacity, {
        toValue: 0,
        duration: 140,
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start(() => commit(action));
      return;
    }
    const target =
      action === 'like'
        ? { x: w * 1.45, y: 0 }
        : action === 'pass'
          ? { x: -w * 1.45, y: 0 }
          : { x: 0, y: -h * 1.25 };
    Animated.timing(pan, {
      toValue: target,
      duration: 280,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start(() => commit(action));
  };
  const flingRef = useRef(fling);
  flingRef.current = fling;

  useImperativeHandle(ref, () => ({
    fling: action => flingRef.current(action),
    reset: () => {
      Animated.spring(pan, {
        toValue: { x: 0, y: 0 },
        friction: 8,
        tension: 70,
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start();
      Animated.timing(opacity, {
        toValue: 1,
        duration: 160,
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start();
      Animated.spring(progress, {
        toValue: 0,
        friction: 8,
        tension: 70,
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start();
    },
  }));

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 8 || Math.abs(g.dy) > 8,
      onPanResponderMove: (_e, g) => {
        pan.setValue({ x: g.dx, y: g.dy });
        progress.setValue(dragProgress(g.dx, g.dy));
      },
      onPanResponderRelease: (_e, g) => {
        // PanResponder velocity is px/ms; swipeLogic expects px/s.
        const action = decideSwipe(g.dx, g.dy, g.vx * 1000, g.vy * 1000);
        if (action) {
          flingRef.current(action);
        } else if (Math.abs(g.dx) < 6 && Math.abs(g.dy) < 6) {
          callbacks.current.onPress();
        } else {
          Animated.spring(pan, {
            toValue: { x: 0, y: 0 },
            friction: 7,
            tension: 65,
            useNativeDriver: USE_NATIVE_DRIVER,
          }).start();
          Animated.spring(progress, {
            toValue: 0,
            friction: 7,
            tension: 65,
            useNativeDriver: USE_NATIVE_DRIVER,
          }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(pan, {
          toValue: { x: 0, y: 0 },
          useNativeDriver: USE_NATIVE_DRIVER,
        }).start();
        progress.setValue(0);
      },
    }),
  ).current;

  const rest = stackTransform(depth, 0);
  const lifted = stackTransform(depth, 1);
  const behindStyle = {
    transform: [
      {
        scale: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [rest.scale, lifted.scale],
        }),
      },
      {
        translateY: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [rest.translateY, lifted.translateY],
        }),
      },
    ],
    opacity: progress.interpolate({
      inputRange: [0, 1],
      outputRange: [rest.opacity, lifted.opacity],
    }),
  };

  const rotate = pan.x.interpolate({
    inputRange: [-width / 2, 0, width / 2],
    outputRange: reducedMotion ? ['0deg', '0deg', '0deg'] : ['-13deg', '0deg', '13deg'],
    extrapolate: 'clamp',
  });
  const stampStyle = (kind: 'like' | 'pass' | 'super') => {
    if (kind === 'like') {
      return {
        opacity: pan.x.interpolate({
          inputRange: [0, SWIPE.stampFullAt],
          outputRange: [0, 1],
          extrapolate: 'clamp' as const,
        }),
        transform: [
          { rotate: '-12deg' },
          {
            scale: pan.x.interpolate({
              inputRange: [0, SWIPE.stampFullAt],
              outputRange: [0.7, 1],
              extrapolate: 'clamp' as const,
            }),
          },
        ],
      };
    }
    if (kind === 'pass') {
      return {
        opacity: pan.x.interpolate({
          inputRange: [-SWIPE.stampFullAt, 0],
          outputRange: [1, 0],
          extrapolate: 'clamp' as const,
        }),
        transform: [
          { rotate: '12deg' },
          {
            scale: pan.x.interpolate({
              inputRange: [-SWIPE.stampFullAt, 0],
              outputRange: [1, 0.7],
              extrapolate: 'clamp' as const,
            }),
          },
        ],
      };
    }
    return {
      opacity: Animated.multiply(
        pan.y.interpolate({
          inputRange: [-SWIPE.stampFullAt, 0],
          outputRange: [1, 0],
          extrapolate: 'clamp' as const,
        }),
        pan.x.interpolate({
          inputRange: [-220, 0, 220],
          outputRange: [0, 1, 0],
          extrapolate: 'clamp' as const,
        }),
      ),
      transform: [
        {
          scale: pan.y.interpolate({
            inputRange: [-SWIPE.stampFullAt, 0],
            outputRange: [1, 0.7],
            extrapolate: 'clamp' as const,
          }),
        },
      ],
    };
  };

  return (
    <Animated.View
      style={[
        styles.outer,
        { width, height, zIndex: 10 - depth },
        isTop
          ? {
              transform: [
                { translateX: pan.x },
                { translateY: pan.y },
                { rotate },
                { scale: entrance },
              ],
              opacity,
            }
          : behindStyle,
      ]}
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
          onPress();
        } else if (name === 'like' || name === 'pass' || name === 'super_like') {
          fling(name);
        }
      }}
      {...(isTop ? panResponder.panHandlers : {})}>
      <CardFace shift={shift} width={width} height={height} onMenu={isTop ? onMenu : undefined} />
      <SwipeStamp kind="like" style={stampStyle('like')} AnimatedView={Animated.View} />
      <SwipeStamp kind="pass" style={stampStyle('pass')} AnimatedView={Animated.View} />
      <SwipeStamp kind="super" style={stampStyle('super')} AnimatedView={Animated.View} />
    </Animated.View>
  );
});

export const SwipeDeck = forwardRef<SwipeDeckHandle, SwipeDeckProps>(
  ({ shifts, width, height, onSwipe, onPress, onMenu }, ref) => {
    const progress = useRef(new Animated.Value(0)).current;
    const topRef = useRef<SwipeDeckHandle>(null);
    const topId = shifts[0]?.id;

    useEffect(() => {
      Animated.spring(progress, {
        toValue: 0,
        friction: 8,
        tension: 70,
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [topId]);

    useImperativeHandle(ref, () => ({
      fling: action => topRef.current?.fling(action),
      reset: () => topRef.current?.reset(),
    }));

    return (
      <Animated.View style={[styles.deck, { width, height: height + 34 }]}>
        {shifts
          .map((shift, depth) => (
            <WebSwipeCard
              key={shift.id}
              ref={depth === 0 ? topRef : undefined}
              shift={shift}
              width={width}
              height={height}
              depth={depth}
              progress={progress}
              onSwipe={action => onSwipe(shift, action)}
              onPress={() => onPress(shift)}
              onMenu={() => onMenu(shift)}
            />
          ))
          .reverse()}
      </Animated.View>
    );
  },
);

const styles = StyleSheet.create({
  deck: { position: 'relative', alignItems: 'center' },
  outer: { position: 'absolute', top: 0, alignSelf: 'center', cursor: 'grab' } as never,
});
