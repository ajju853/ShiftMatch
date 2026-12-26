import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, Dimensions, TouchableOpacity, Alert,
} from 'react-native';
import { PremiumSwipeCard } from './PremiumSwipeCard';
import { PREMIUM_COLORS, createShadow } from '../../constants/premium';
import { useSwipeStore } from '../../store/swipeStore';
import { apiErrorMessage } from '../../api/client';
import { Shift, SwipeAction } from '../../types/api';
import { Haptics } from '../../utils/haptics';

const { width, height } = Dimensions.get('window');

export const PremiumSwipeDeck: React.FC<{ onMatch?: (shift: Shift) => void }> = ({ onMatch }) => {
  const { shifts, currentIndex, error, fetchShifts, swipe } = useSwipeStore();
  const [isLoading, setIsLoading] = useState(true);

  const loadShifts = useCallback(async () => {
    setIsLoading(true);
    await fetchShifts();
    setIsLoading(false);
  }, [fetchShifts]);

  useEffect(() => { loadShifts(); }, [loadShifts]);

  const doSwipe = async (action: SwipeAction) => {
    const current = shifts[currentIndex];
    if (!current) {return;}
    try {
      const result = await swipe(current.id, action);
      if (action !== 'pass' && result.match_status === 'pending_employer') {
        // Like/super-like = request gayi; asal match employer ke accept par hoga.
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        onMatch?.(current);
      }
    } catch (e) {
      Alert.alert('Swipe fail', apiErrorMessage(e));
    }
  };

  const handleSwipeLeft = () => doSwipe('pass');
  const handleSwipeRight = () => doSwipe('like');
  const handleSwipeUp = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    return doSwipe('super_like');
  };

  const shift = shifts[currentIndex];
  const nextShift = shifts[currentIndex + 1];
  const nextNextShift = shifts[currentIndex + 2];

  if (isLoading) {
    return (
      <View style={styles.center}>
        <View style={styles.skeleton} />
      </View>
    );
  }

  if (error && shifts.length === 0) {
    return (
      <View style={styles.center}>
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Shifts load nahi hui</Text>
          <Text style={styles.emptySub}>{error}</Text>
          <TouchableOpacity style={styles.refreshBtn} onPress={loadShifts}>
            <Text style={styles.refreshBtnText}>Dobara try karo</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (!shift) {
    return (
      <View style={styles.center}>
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Abhi koi shift nahi</Text>
          <Text style={styles.emptySub}>Tumhare sheher me open shifts aate hi yahan dikhengi. Profile me city/area sahi rakho.</Text>
          <TouchableOpacity style={styles.refreshBtn} onPress={loadShifts}>
            <Text style={styles.refreshBtnText}>Refresh</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {nextNextShift && (
        <View style={[styles.stackCard, { transform: [{ translateY: -16 }, { scale: 0.92 }] }]}>
          <View style={[styles.placeholderCard, { opacity: 0.3 }]} />
        </View>
      )}
      {nextShift && (
        <View style={[styles.stackCard, { transform: [{ translateY: -8 }, { scale: 0.96 }] }]}>
          <View style={[styles.placeholderCard, { opacity: 0.6 }]} />
        </View>
      )}
      <PremiumSwipeCard
        shift={shift}
        onSwipeLeft={handleSwipeLeft}
        onSwipeRight={handleSwipeRight}
        onSwipeUp={handleSwipeUp}
      />

      <View style={styles.actions}>
        <TouchableOpacity style={[styles.actionBtn, styles.passBtn]} onPress={handleSwipeLeft}>
          <Text style={styles.actionText}>✕</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.actionBtn, styles.superBtn]} onPress={handleSwipeUp}>
          <Text style={styles.actionText}>★</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.actionBtn, styles.likeBtn]} onPress={handleSwipeRight}>
          <Text style={styles.actionText}>♥</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: PREMIUM_COLORS.background, position: 'relative' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16 },
  stackCard: { position: 'absolute', width: width - 32, height: height * 0.7, borderRadius: 16, overflow: 'hidden' },
  placeholderCard: { flex: 1, backgroundColor: PREMIUM_COLORS.backgroundTertiary, borderRadius: 16 },
  actions: {
    position: 'absolute', bottom: 20, flexDirection: 'row', justifyContent: 'center', gap: 24, width: '100%', paddingHorizontal: 32,
  },
  actionBtn: { width: 60, height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center', ...createShadow(3, 0.1, 6, 3) },
  passBtn: { backgroundColor: '#FEE2E2' },
  superBtn: { width: 68, height: 68, borderRadius: 34, backgroundColor: '#DBEAFE', transform: [{ scale: 1.1 }] },
  likeBtn: { backgroundColor: '#D1FAE5' },
  actionText: { fontSize: 26, fontWeight: 'bold', color: PREMIUM_COLORS.textPrimary },
  skeleton: { width: width - 32, height: height * 0.7, borderRadius: 16, backgroundColor: PREMIUM_COLORS.backgroundTertiary },
  emptyCard: {
    width: width - 64, padding: 32, borderRadius: 16, alignItems: 'center', gap: 12,
    backgroundColor: '#FFFFFF',
    ...createShadow(4, 0.08, 12, 3),
  },
  emptyTitle: { fontSize: 22, fontWeight: '700', color: PREMIUM_COLORS.textPrimary },
  emptySub: { fontSize: 15, color: PREMIUM_COLORS.textSecondary, textAlign: 'center' },
  refreshBtn: { backgroundColor: PREMIUM_COLORS.primary, paddingHorizontal: 28, paddingVertical: 12, borderRadius: 12, marginTop: 8 },
  refreshBtnText: { fontSize: 15, fontWeight: '600', color: '#FFFFFF' },
});
