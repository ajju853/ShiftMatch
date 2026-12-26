import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSharedValue, withSpring } from 'react-native-reanimated';
import { Shift, SwipeAction } from '../../types/api';
import { SwipeCard, SwipeCardHandle } from './SwipeCard';

export interface SwipeDeckHandle {
  fling: (action: SwipeAction) => void;
  reset: () => void;
}

export interface SwipeDeckProps {
  /** Top card first, up to 3 (stack peek). */
  shifts: Shift[];
  width: number;
  height: number;
  onSwipe: (shift: Shift, action: SwipeAction) => void;
  onPress: (shift: Shift) => void;
  onMenu: (shift: Shift) => void;
}

/** Native deck: reanimated shared progress drives stack peek scale-up. */
export const SwipeDeck = forwardRef<SwipeDeckHandle, SwipeDeckProps>(
  ({ shifts, width, height, onSwipe, onPress, onMenu }, ref) => {
    const progress = useSharedValue(0);
    const topRef = useRef<SwipeCardHandle>(null);
    const topId = shifts[0]?.id;

    useEffect(() => {
      progress.value = withSpring(0, { damping: 20, stiffness: 260 });
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [topId]);

    useImperativeHandle(ref, () => ({
      fling: action => topRef.current?.fling(action),
      reset: () => topRef.current?.reset(),
    }));

    return (
      <View style={[styles.deck, { width, height: height + 34 }]}>
        {shifts
          .map((shift, depth) => (
            <SwipeCard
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
      </View>
    );
  },
);

const styles = StyleSheet.create({
  deck: { position: 'relative', alignItems: 'center' },
});
