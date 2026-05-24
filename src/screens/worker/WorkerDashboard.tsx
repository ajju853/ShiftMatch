import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, useWindowDimensions,
  ActivityIndicator, Animated, PanResponder, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { COLORS } from '../../constants/colors';
import { useSwipeStore } from '../../store/swipeStore';

const SWIPE_THRESHOLD = 100;
const ROTATE_DEG = 10;
const STACK_OFFSET = 6;
const STACK_SCALE = 0.04;

function SwipeCard({ shift, onSwipe, isTop, width, height: screenH }: any) {
  const pan = useRef(new Animated.ValueXY()).current;
  const likeOpacity = useRef(new Animated.Value(0)).current;
  const nopeOpacity = useRef(new Animated.Value(0)).current;

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: () => isTop,
      onPanResponderMove: (_, gs) => {
        pan.setValue({ x: gs.dx, y: gs.dy });
        const ratio = Math.min(Math.abs(gs.dx) / SWIPE_THRESHOLD, 1);
        likeOpacity.setValue(gs.dx > 0 ? ratio : 0);
        nopeOpacity.setValue(gs.dx < 0 ? ratio : 0);
      },
      onPanResponderRelease: (_, gs) => {
        if (Math.abs(gs.dx) > SWIPE_THRESHOLD) {
          const dir = gs.dx > 0 ? 'right' : 'left';
          Animated.timing(pan, {
            toValue: { x: gs.dx > 0 ? width + 100 : -width - 100, y: gs.dy * 0.5 },
            duration: 250, useNativeDriver: false,
          }).start(() => onSwipe(dir));
        } else {
          Animated.spring(pan, {
            toValue: { x: 0, y: 0 }, friction: 7, useNativeDriver: false,
          }).start();
          Animated.timing(likeOpacity, { toValue: 0, duration: 200, useNativeDriver: false }).start();
          Animated.timing(nopeOpacity, { toValue: 0, duration: 200, useNativeDriver: false }).start();
        }
      },
    })
  ).current;

  const rotate = pan.x.interpolate({
    inputRange: [-width / 2, 0, width / 2],
    outputRange: [-ROTATE_DEG, 0, ROTATE_DEG],
  });

  const cardH = Math.min(screenH * 0.58, 520);

  return (
    <Animated.View
      style={[styles.card, { width: width - 32, height: cardH }, { transform: [...pan.getTranslateTransform(), { rotate }] }]}
      {...panResponder.panHandlers}
    >
      <View style={[styles.cardTop, { height: cardH * 0.38 }]}>
        <View style={styles.cardTopInner}>
          <View style={styles.cardActions}>
            <TouchableOpacity style={styles.cardActionBtn}>
              <Ionicons name="heart-outline" size={18} color="rgba(255,255,255,0.8)" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.cardActionBtn}>
              <Ionicons name="bookmark-outline" size={18} color="rgba(255,255,255,0.8)" />
            </TouchableOpacity>
          </View>
          <View style={styles.cardEmployer}>
            <View style={styles.cardEmployerAvatar}>
              <Text style={styles.cardEmployerAvatarText}>{shift.employerName.charAt(0)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardEmployerName}>{shift.employerName}</Text>
              <View style={styles.cardRatingRow}>
                <Ionicons name="star" size={10} color="#FFD43B" />
                <Text style={styles.cardRatingText}>{shift.employerRating}</Text>
                <View style={styles.cardDot} />
                <Ionicons name="location-outline" size={10} color="rgba(255,255,255,0.5)" />
                <Text style={styles.cardRatingText}>{shift.distance.toFixed(1)} km</Text>
              </View>
            </View>
            <View style={styles.cardRateBadge}>
              <Text style={styles.cardRateValue}>${shift.hourlyRate}</Text>
              <Text style={styles.cardRateLabel}>/hr</Text>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.cardBody}>
        <Text style={styles.cardTitle}>{shift.title}</Text>
        <Text style={styles.cardDesc} numberOfLines={2}>{shift.description}</Text>
        <View style={styles.cardMeta}>
          <Ionicons name="time-outline" size={14} color={COLORS.textLighter} />
          <Text style={styles.cardMetaText}>
            {new Date(shift.startTime).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}
          </Text>
          <View style={styles.cardMetaDot} />
          <Ionicons name="people-outline" size={14} color={COLORS.success} />
          <Text style={[styles.cardMetaText, { color: COLORS.success }]}>
            {shift.spotsAvailable} spot{shift.spotsAvailable > 1 ? 's' : ''}
          </Text>
        </View>
        <View style={styles.cardSkills}>
          {shift.skillsRequired.map((s: string, i: number) => (
            <View key={i} style={styles.cardSkill}><Text style={styles.cardSkillText}>{s}</Text></View>
          ))}
        </View>
      </View>

      <Animated.View style={[styles.likeStamp, { opacity: likeOpacity }]}>
        <Text style={styles.likeStampText}>LIKE</Text>
      </Animated.View>
      <Animated.View style={[styles.nopeStamp, { opacity: nopeOpacity }]}>
        <Text style={styles.nopeStampText}>NOPE</Text>
      </Animated.View>
    </Animated.View>
  );
}

export default function WorkerDashboard({ navigation }: any) {
  const { width, height: screenH } = useWindowDimensions();
  const { shifts, isLoading, fetchShifts, swipe } = useSwipeStore();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showMatch, setShowMatch] = useState(false);

  useEffect(() => { fetchShifts(); }, []);

  const displayShifts = shifts.length > 0 ? shifts : [];

  const handleSwipe = async (dir: 'left' | 'right') => {
    const shift = displayShifts[currentIndex];
    if (!shift) return;
    const action = dir === 'right' ? 'LIKE' : 'PASS';
    const result = await swipe(shift.id, action as any);
    setCurrentIndex(prev => prev + 1);
    if (result.isMatch) {
      setShowMatch(true);
      setTimeout(() => setShowMatch(false), 2500);
    }
  };

  const cardW = width - 32;
  const cardH = Math.min(screenH * 0.58, 520);

  if (isLoading && displayShifts.length === 0) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}><ActivityIndicator size="large" color={COLORS.primary} /></View>
      </SafeAreaView>
    );
  }

  if (currentIndex >= displayShifts.length) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerLogo}>Shiftmatch</Text>
          <TouchableOpacity style={styles.headerBtn}>
            <Ionicons name="options-outline" size={20} color={COLORS.text} />
          </TouchableOpacity>
        </View>
        <View style={styles.center}>
          <View style={styles.emptyIconWrap}>
            <Ionicons name="search" size={40} color={COLORS.primary} />
          </View>
          <Text style={styles.emptyTitle}>No more shifts</Text>
          <Text style={styles.emptySub}>Check back later</Text>
          <TouchableOpacity style={styles.emptyBtn} onPress={() => { setCurrentIndex(0); fetchShifts(); }}>
            <Ionicons name="refresh" size={16} color="#FFF" />
            <Text style={styles.emptyBtnText}>Refresh</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const visibleShifts = displayShifts.slice(currentIndex, currentIndex + 3);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerLogo}>Shiftmatch</Text>
        <TouchableOpacity style={styles.headerBtn}>
          <Ionicons name="options-outline" size={20} color={COLORS.text} />
        </TouchableOpacity>
      </View>

      <View style={[styles.deck, { height: cardH + 20 }]}>
        {visibleShifts.reverse().map((shift, i) => {
          const scale = 1 - (visibleShifts.length - 1 - i) * STACK_SCALE;
          const translateY = (visibleShifts.length - 1 - i) * STACK_OFFSET;
          const isTop = i === visibleShifts.length - 1;
          return (
            <View
              key={shift.id}
              style={[
                styles.stackCard,
                { width: cardW, height: cardH, transform: [{ scale }, { translateY }], zIndex: isTop ? 10 : 0 },
              ]}
              pointerEvents={isTop ? 'auto' : 'none'}
            >
              {isTop ? (
                <SwipeCard shift={shift} isTop onSwipe={handleSwipe} width={width} height={screenH} />
              ) : (
                <View style={[styles.cardBack, { width: cardW, height: cardH }]} />
              )}
            </View>
          );
        })}
      </View>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.footerBtn} onPress={() => handleSwipe('left')}>
          <View style={[styles.footerBtnInner, styles.passBtnInner]}>
            <Ionicons name="close" size={24} color={COLORS.error} />
          </View>
        </TouchableOpacity>
        <TouchableOpacity style={styles.footerBtn} onPress={() => handleSwipe('right')}>
          <View style={[styles.footerBtnInner, styles.likeBtnInner]}>
            <Ionicons name="checkmark" size={24} color="#FFF" />
          </View>
        </TouchableOpacity>
      </View>

      {showMatch && (
        <View style={styles.matchOverlay}>
          <View style={styles.matchCard}>
            <Ionicons name="heart-circle" size={64} color={COLORS.primary} />
            <Text style={styles.matchTitle}>It's a Match!</Text>
            <Text style={styles.matchSub}>{displayShifts[currentIndex - 1]?.employerName}</Text>
            <TouchableOpacity style={styles.matchBtn} onPress={() => { setShowMatch(false); navigation.navigate('Matches'); }}>
              <Text style={styles.matchBtnText}>Send a message</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 24, paddingTop: 8, paddingBottom: 4,
  },
  headerLogo: { fontSize: 24, fontWeight: '800', color: COLORS.text, letterSpacing: -0.5 },
  headerBtn: {
    width: 36, height: 36, borderRadius: 10, backgroundColor: COLORS.surface,
    justifyContent: 'center', alignItems: 'center',
    ...Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4 }, android: { elevation: 2 } }),
  },
  deck: { justifyContent: 'center', alignItems: 'center', marginTop: 4 },
  stackCard: { position: 'absolute' },
  card: { backgroundColor: COLORS.surface, borderRadius: 20, overflow: 'hidden' },
  cardBack: { backgroundColor: COLORS.surfaceAlt, borderRadius: 20, opacity: 0.5 },
  cardTop: { backgroundColor: COLORS.primary, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  cardTopInner: { flex: 1, padding: 16, justifyContent: 'space-between' },
  cardActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  cardActionBtn: {
    width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center', alignItems: 'center',
  },
  cardEmployer: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardEmployerAvatar: {
    width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.25)',
    justifyContent: 'center', alignItems: 'center',
  },
  cardEmployerAvatarText: { fontSize: 16, fontWeight: '700', color: '#FFF' },
  cardEmployerName: { fontSize: 14, fontWeight: '600', color: '#FFF' },
  cardRatingRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 1 },
  cardRatingText: { fontSize: 10, color: 'rgba(255,255,255,0.75)' },
  cardDot: { width: 2, height: 2, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.4)', marginHorizontal: 3 },
  cardRateBadge: { alignItems: 'center' },
  cardRateValue: { fontSize: 18, fontWeight: '700', color: '#FFF' },
  cardRateLabel: { fontSize: 9, color: 'rgba(255,255,255,0.7)' },
  cardBody: { padding: 18, flex: 1, justifyContent: 'space-between' },
  cardTitle: { fontSize: 18, fontWeight: '700', color: COLORS.text, marginBottom: 3 },
  cardDesc: { fontSize: 12, color: COLORS.textLight, lineHeight: 16, marginBottom: 10 },
  cardMeta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 10 },
  cardMetaText: { fontSize: 11, color: COLORS.textLighter, fontWeight: '500' },
  cardMetaDot: { width: 2, height: 2, borderRadius: 1, backgroundColor: COLORS.border, marginHorizontal: 6 },
  cardSkills: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  cardSkill: { backgroundColor: COLORS.chipBackground, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  cardSkillText: { fontSize: 10, color: COLORS.chipText, fontWeight: '500' },
  likeStamp: { position: 'absolute', top: 32, left: 20, borderWidth: 2.5, borderColor: COLORS.success, borderRadius: 6, paddingHorizontal: 12, paddingVertical: 4, transform: [{ rotate: '-15deg' }] },
  likeStampText: { fontSize: 24, fontWeight: '800', color: COLORS.success, letterSpacing: 2 },
  nopeStamp: { position: 'absolute', top: 32, right: 20, borderWidth: 2.5, borderColor: COLORS.error, borderRadius: 6, paddingHorizontal: 12, paddingVertical: 4, transform: [{ rotate: '15deg' }] },
  nopeStampText: { fontSize: 22, fontWeight: '800', color: COLORS.error, letterSpacing: 2 },
  footer: { flexDirection: 'row', justifyContent: 'center', gap: 28, paddingVertical: 12, paddingBottom: 20 },
  footerBtn: { padding: 2 },
  footerBtnInner: { width: 52, height: 52, borderRadius: 26, justifyContent: 'center', alignItems: 'center' },
  passBtnInner: { backgroundColor: '#FFF', borderWidth: 2, borderColor: COLORS.border },
  likeBtnInner: { backgroundColor: COLORS.primary },
  emptyIconWrap: { width: 80, height: 80, borderRadius: 40, backgroundColor: `${COLORS.primary}10`, justifyContent: 'center', alignItems: 'center', marginBottom: 18 },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: COLORS.text, marginBottom: 4 },
  emptySub: { fontSize: 13, color: COLORS.textLight, marginBottom: 24 },
  emptyBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.primary, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 22 },
  emptyBtnText: { color: '#FFF', fontWeight: '600', fontSize: 14 },
  matchOverlay: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.45)', zIndex: 100 },
  matchCard: { backgroundColor: COLORS.surface, borderRadius: 24, padding: 36, alignItems: 'center', width: 300 },
  matchTitle: { fontSize: 26, fontWeight: '800', color: COLORS.text, marginTop: 10, letterSpacing: -0.5 },
  matchSub: { fontSize: 14, color: COLORS.textLight, marginTop: 4, marginBottom: 22 },
  matchBtn: { backgroundColor: COLORS.primary, paddingHorizontal: 28, paddingVertical: 12, borderRadius: 22 },
  matchBtnText: { color: '#FFF', fontWeight: '700', fontSize: 14 },
});
