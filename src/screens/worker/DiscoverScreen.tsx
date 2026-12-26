import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { ApiError, apiErrorMessage, toApiError } from '../../api/client';
import { shiftsApi } from '../../api/shifts';
import { ShiftCard } from '../../components/domain/cards';
import { MatchCelebration } from '../../components/domain/MatchCelebration';
import { SafetyActions, SafetyTarget } from '../../components/domain/SafetyActions';
import { SwipeDeck, SwipeDeckHandle } from '../../components/swipe/SwipeDeck';
import {
  keyboardAction,
  mergeFeedPage,
  planUndo,
  shouldLoadMore,
} from '../../components/swipe/swipeLogic';
import { Button, IconButton } from '../../components/ui/Button';
import { Banner, CardSkeletonList, EmptyState, ErrorState, Skeleton, useToast } from '../../components/ui/Feedback';
import { Screen } from '../../components/ui/Screen';
import { Chip, SegmentedControl } from '../../components/ui/Select';
import { SearchInput } from '../../components/ui/TextField';
import { borderRadius, colors, discover, palette, spacing, typography } from '../../constants/theme';
import { useResponsive } from '../../hooks/useResponsive';
import { ScreenProps } from '../../navigation/types';
import { useAuthStore } from '../../store/authStore';
import { MatchStatus, Shift, ShiftCategory, SwipeAction } from '../../types/api';
import { formatINR, formatShiftDate, formatTimeRange } from '../../utils/format';
import { Haptics } from '../../utils/haptics';
import { createShadow } from '../../utils/platform';
import { CATEGORY_LABEL } from '../../utils/status';

type SortKey = 'score' | 'pay' | 'date';

const FEED_PAGE_SIZE = 50;
type ViewMode = 'swipe' | 'list';

interface LastSwipe {
  shift: Shift;
  action: SwipeAction;
  matchStatus: MatchStatus | null;
  deckIndex: number;
}

/**
 * Discover (SCR-005/007) — premium full-screen swipe deck.
 * Immersive cards + stack peek + drag physics (SwipeCard), action row
 * (undo/pass/super-like/like), keyboard arrows on web, designed empty
 * state, collapsible filters, list view parity. Real API only:
 * like/super-like = application (super-like ranks first for the employer),
 * booking only after employer accept. Undo is honest (see planUndo).
 */
export default function DiscoverScreen({ navigation, params }: ScreenProps) {
  const toast = useToast();
  const user = useAuthStore(s => s.user);
  const { width, height, isDesktop, isPhone } = useResponsive();
  const [view, setView] = useState<ViewMode>('swipe');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [category, setCategory] = useState<ShiftCategory | null>(
    (params.category as ShiftCategory) || null,
  );
  const [area, setArea] = useState('');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortKey>('score');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [total, setTotal] = useState(0);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  const [appliedIds, setAppliedIds] = useState<Record<string, string>>({});
  const [lastSwipe, setLastSwipe] = useState<LastSwipe | null>(null);
  const [celebration, setCelebration] = useState<{ shift: Shift; matchId: string | null } | null>(null);
  const [safetyTarget, setSafetyTarget] = useState<SafetyTarget | null>(null);
  const loadId = useRef(0);
  const topCardRef = useRef<SwipeDeckHandle>(null);

  const load = useCallback(async () => {
    const id = ++loadId.current;
    setLoading(true);
    setError(null);
    try {
      const page = await shiftsApi.feed({
        category: category ?? undefined,
        area: area.trim() || undefined,
        lat: coords?.lat,
        lng: coords?.lng,
        limit: FEED_PAGE_SIZE,
        offset: 0,
      });
      if (loadId.current === id) {
        setShifts(page.items);
        setTotal(page.total);
        setIndex(0);
        setLastSwipe(null);
      }
    } catch (e) {
      if (loadId.current === id) {
        setError(toApiError(e));
      }
    } finally {
      if (loadId.current === id) {
        setLoading(false);
      }
    }
  }, [category, area, coords]);

  useEffect(() => {
    load();
  }, [load]);

  // BH-39: feed 50 par rukti thi — shifts beyond 50 unreachable thi.
  // Offset pagination: deck ke aakhri cards par auto-load, list view me
  // button. Offset = kitni shifts fetch ho chuki (swiped cards bhi loaded
  // list me rehti hain, isliye offset stable hai; dedupe mergeFeedPage me).
  const hasMore = shifts.length < total;
  const loadMore = useCallback(async () => {
    if (loading || loadingMore || shifts.length >= total) {
      return;
    }
    const id = loadId.current;
    setLoadingMore(true);
    try {
      const page = await shiftsApi.feed({
        category: category ?? undefined,
        area: area.trim() || undefined,
        lat: coords?.lat,
        lng: coords?.lng,
        limit: FEED_PAGE_SIZE,
        offset: shifts.length,
      });
      if (loadId.current === id) {
        setShifts(prev => mergeFeedPage(prev, page.items));
        setTotal(page.total);
      }
    } catch (e) {
      toast(apiErrorMessage(e), 'error');
    } finally {
      setLoadingMore(false);
    }
  }, [loading, loadingMore, shifts.length, total, category, area, coords, toast]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = q
      ? shifts.filter(
          s =>
            s.title.toLowerCase().includes(q) ||
            s.area.toLowerCase().includes(q) ||
            (s.employer_business_name ?? '').toLowerCase().includes(q) ||
            s.required_skills.some(skill => skill.toLowerCase().includes(q)),
        )
      : shifts;
    const sorted = [...filtered];
    if (sort === 'pay') {
      sorted.sort((a, b) => b.pay_inr - a.pay_inr);
    } else if (sort === 'date') {
      sorted.sort((a, b) => (a.date < b.date ? -1 : 1));
    } else {
      sorted.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
    }
    return sorted;
  }, [shifts, search, sort]);

  const current = visible[index];
  const cardWidth = Math.min(width - (isPhone ? spacing[8] : spacing[12]), isDesktop ? 470 : 520);
  const cardHeight = isDesktop
    ? Math.max(500, Math.min(600, height - 340))
    : Math.max(410, Math.min(560, height - 414));

  const doSwipe = useCallback(
    async (shift: Shift, action: SwipeAction, fromDeck: boolean) => {
      if (busy) {
        topCardRef.current?.reset();
        return;
      }
      setBusy(true);
      const deckIndex = index;
      if (fromDeck) {
        // Optimistic advance: the card has already flung off-screen.
        setIndex(i => i + 1);
      }
      try {
        const result = await shiftsApi.swipe(shift.id, action);
        if (fromDeck) {
          setLastSwipe({ shift, action, matchStatus: result.match_status, deckIndex });
        }
        if (action === 'pass') {
          toast('Pass kar diya — undo button se wapas la sakte ho', 'info');
        } else {
          setAppliedIds(prev => ({ ...prev, [shift.id]: result.match_id ?? '' }));
          if (result.match_status === 'matched' || result.match_status === 'confirmed') {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            setCelebration({ shift, matchId: result.match_id });
          } else if (action === 'super_like') {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
            toast('Super like bhej diya — employer ki list me tum sabse pehle dikhoge!');
          } else {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            toast('Request bhej di! Employer accept kare to match hoga — abhi booking nahi hai.');
          }
        }
      } catch (e) {
        toast(apiErrorMessage(e), 'error');
        if (fromDeck) {
          setIndex(deckIndex);
          // Card remounts at deckIndex; give it a frame, then spring back.
          setTimeout(() => topCardRef.current?.reset(), 60);
        }
      } finally {
        setBusy(false);
      }
    },
    [busy, index, toast],
  );

  const flingTop = useCallback(
    (action: SwipeAction) => {
      if (!current || busy) {
        return;
      }
      if (topCardRef.current) {
        topCardRef.current.fling(action);
      } else {
        doSwipe(current, action, true);
      }
    },
    [current, busy, doSwipe],
  );

  const undo = useCallback(async () => {
    if (!lastSwipe || busy || lastSwipe.deckIndex !== index - 1) {
      return;
    }
    const plan = planUndo(lastSwipe.action, lastSwipe.matchStatus);
    if (plan === 'blocked') {
      toast('Employer ne accept kar liya hai — ye undo nahi ho sakta. Bookings me dekho.', 'info');
      setLastSwipe(null);
      return;
    }
    if (plan === 'withdraw') {
      setBusy(true);
      try {
        const result = await shiftsApi.swipe(lastSwipe.shift.id, 'pass');
        if (result.match_status === 'matched' || result.match_status === 'confirmed') {
          toast('Employer ne accept kar liya hai — ye undo nahi ho sakta.', 'info');
          setLastSwipe(null);
          return;
        }
        setAppliedIds(prev => {
          const next = { ...prev };
          delete next[lastSwipe.shift.id];
          return next;
        });
        toast('Request wapas le li — card dobara saamne hai', 'info');
      } catch (e) {
        toast(apiErrorMessage(e), 'error');
        return;
      } finally {
        setBusy(false);
      }
    } else {
      toast('Card wapas aa gaya', 'info');
    }
    Haptics.selectionAsync();
    setIndex(lastSwipe.deckIndex);
    setLastSwipe(null);
  }, [lastSwipe, busy, index, toast]);

  // Web keyboard: ← pass · → like · ↑ super-like · U undo · Enter detail.
  useEffect(() => {
    if (Platform.OS !== 'web' || view !== 'swipe') {
      return undefined;
    }
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
        return;
      }
      const action = keyboardAction(event.key);
      if (!action) {
        return;
      }
      event.preventDefault();
      if (action === 'undo') {
        undo();
      } else if (action === 'detail') {
        if (current) {
          navigation.navigate('ShiftDetail', { shiftId: current.id });
        }
      } else {
        flingTop(action);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view, flingTop, undo, current, navigation]);

  // Deck khatm hone se pehle next page (search ke time nahi — search sirf
  // loaded cards par hai, list view ka load-more button wahan kaam aayega).
  useEffect(() => {
    if (
      view === 'swipe' &&
      search.trim() === '' &&
      shouldLoadMore(index, shifts.length, total)
    ) {
      loadMore();
    }
  }, [view, search, index, shifts.length, total, loadMore]);

  const requestNearMe = () => {
    if (coords) {
      setCoords(null);
      toast('Distance band kar diya — sirf area dikhega', 'info');
      return;
    }
    if (Platform.OS !== 'web' || typeof navigator === 'undefined' || !navigator.geolocation) {
      toast('Is device par location abhi available nahi hai — area se andaza lagao.', 'info');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      pos => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        toast('Distance on — area tak ka approx distance dikhega (exact jagah match ke baad)');
      },
      () => toast('Location permission nahi mili — area hi dikhega.', 'info'),
      { timeout: 8000 },
    );
  };

  const clearFilters = () => {
    setCategory(null);
    setArea('');
    setSearch('');
    setSort('score');
  };
  const filtersActive = category !== null || area.trim() !== '' || search.trim() !== '' || sort !== 'score';

  const actionButton = (
    label: string,
    icon: string,
    tone: { bg: string; fg: string; ring: string },
    size: number,
    onPress: () => void,
    disabled: boolean,
  ) => (
    <View style={styles.actionWrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          styles.actionButton,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: tone.bg,
            borderColor: tone.ring,
          },
          pressed && styles.actionPressed,
          disabled && styles.actionDisabled,
        ]}>
        <Ionicons name={icon} size={size * 0.42} color={tone.fg} />
      </Pressable>
      <Text style={[styles.actionLabel, { color: label === 'Apply' ? palette.success[300] : tone.fg }]}>{label}</Text>
    </View>
  );

  const header = (
    <View style={styles.headerRow}>
      <View style={styles.headerText}>
        <Text style={styles.headerTitle} accessibilityRole="header">
          Discover
        </Text>
        <Text style={styles.headerSubtitle} numberOfLines={1}>
          {loading
            ? 'Tumhare sheher ki open shifts'
            : isPhone
              ? `${total} open shifts`
              : `${total} open shift${total === 1 ? '' : 's'} · like = application`}
        </Text>
      </View>
      {view === 'swipe' && visible.length > 0 && current ? (
        <View style={styles.countPill} accessibilityLabel={`Shift ${index + 1} of ${visible.length}`}>
          <Text style={styles.countPillText}>
            {index + 1} / {search.trim() === '' ? total : visible.length}
          </Text>
        </View>
      ) : null}
      <IconButton
        icon={view === 'swipe' ? 'list-outline' : 'layers-outline'}
        accessibilityLabel={view === 'swipe' ? 'List view dekho' : 'Swipe view dekho'}
        onPress={() => setView(view === 'swipe' ? 'list' : 'swipe')}
      />
      <View>
        <IconButton
          icon="options-outline"
          accessibilityLabel={filtersActive ? 'Filters (lage hue hain)' : 'Filters kholo'}
          onPress={() => setFiltersOpen(o => !o)}
        />
        {filtersActive ? <View style={styles.filterDot} /> : null}
      </View>
    </View>
  );

  const filterPanel = filtersOpen ? (
    <View style={styles.filterPanel}>
      <SearchInput
        value={search}
        onChangeText={setSearch}
        placeholder="Title, area, skill ya employer search karo"
        accessibilityLabel="Shifts search karo"
      />
      <View style={styles.filterRow}>
        <View style={styles.flex}>
          <SearchInput
            value={area}
            onChangeText={setArea}
            placeholder="Area filter — jaise Baner"
            accessibilityLabel="Area se filter karo"
          />
        </View>
        <Chip
          label={coords ? 'Distance on' : 'Near me'}
          icon="navigate-outline"
          selected={!!coords}
          onPress={requestNearMe}
          accessibilityLabel={coords ? 'Distance band karo' : 'Meri location se distance dikhao'}
        />
      </View>
      <SegmentedControl
        accessibilityLabel="Sort karo"
        value={sort}
        onChange={setSort}
        options={[
          { value: 'score', label: 'Best match' },
          { value: 'pay', label: 'Zyada pay' },
          { value: 'date', label: 'Jaldi date' },
        ]}
      />
      {filtersActive ? (
        <Button label="Filter saaf karo" variant="ghost" size="sm" onPress={clearFilters} />
      ) : null}
    </View>
  ) : null;

  const chips = (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.chipScroll}
      contentContainerStyle={styles.chipRow}>
      <Chip label="Sab" selected={category === null} onPress={() => setCategory(null)} />
      {(Object.keys(CATEGORY_LABEL) as ShiftCategory[]).map(cat => (
        <Chip
          key={cat}
          label={CATEGORY_LABEL[cat]}
          selected={category === cat}
          onPress={() => setCategory(category === cat ? null : cat)}
        />
      ))}
    </ScrollView>
  );

  let body: React.ReactNode;
  if (loading) {
    body =
      view === 'swipe' ? (
        <View style={styles.deckWrap}>
          <View
            style={[styles.deckSkeleton, { width: cardWidth, height: cardHeight }]}
            accessibilityLabel="Shifts load ho rahi hain">
            <Skeleton height={cardHeight * 0.44} width="100%" style={styles.skeletonHero} />
            <View style={styles.skeletonBody}>
              <Skeleton height={26} width="72%" />
              <Skeleton height={30} width="42%" />
              <Skeleton height={16} width="84%" />
              <Skeleton height={16} width="64%" />
              <Skeleton height={16} width="52%" />
            </View>
          </View>
          <Text style={styles.hint}>Tumhare liye best shifts dhoondh rahe hain…</Text>
        </View>
      ) : (
        <CardSkeletonList count={3} />
      );
  } else if (error) {
    body = <ErrorState error={error} onRetry={load} />;
  } else if (visible.length === 0) {
    body = (
      <EmptyState
        icon="compass-outline"
        title="Is filter me koi shift nahi"
        message="Category, area ya search badal kar dekho — nayi shifts roz aati hain. Filter saaf karke saari open shifts bhi dekh sakte ho."
        actionLabel="Filter saaf karo"
        onAction={clearFilters}
        secondaryActionLabel="Refresh karo"
        onSecondaryAction={load}
      />
    );
  } else if (view === 'list') {
    body = (
      <View style={[styles.cardGrid, isDesktop && styles.cardGridDesktop]}>
        {visible.map(shift => (
          <View key={shift.id} style={isDesktop ? styles.gridCell : undefined}>
            <ShiftCard
              shift={shift}
              onPress={() => navigation.navigate('ShiftDetail', { shiftId: shift.id })}
              footer={
                appliedIds[shift.id] != null ? (
                  <Banner tone="success" message="Request bhej di — jawab ka wait karo" />
                ) : (
                  <View style={styles.listActions}>
                    <Button
                      label="Pass"
                      variant="secondary"
                      size="sm"
                      disabled={busy}
                      onPress={() => doSwipe(shift, 'pass', false)}
                      style={styles.flex}
                    />
                    <Button
                      label="Super like"
                      variant="secondary"
                      size="sm"
                      icon="star"
                      disabled={busy}
                      onPress={() => doSwipe(shift, 'super_like', false)}
                      style={styles.flex}
                    />
                    <Button
                      label="Apply karo"
                      size="sm"
                      disabled={busy}
                      onPress={() => doSwipe(shift, 'like', false)}
                      style={styles.flex}
                    />
                  </View>
                )
              }
            />
          </View>
        ))}
        {hasMore ? (
          <Button
            label={
              loadingMore
                ? 'Load ho raha hai…'
                : `Aur shifts load karo (${shifts.length}/${total})`
            }
            variant="secondary"
            icon="chevron-down"
            loading={loadingMore}
            disabled={loadingMore}
            onPress={loadMore}
          />
        ) : null}
      </View>
    );
  } else if (!current) {
    body = (
      <View style={styles.deckWrap}>
        <EmptyState
          icon="checkmark-circle-outline"
          title={hasMore ? 'Aur shifts bhi hain!' : 'Sab shifts dekh li!'}
          message={
            hasMore
              ? `${total - shifts.length} aur shifts is filter me hain — load karke deck me lao.`
              : 'Is filter ki saari shifts ho gayi. Nayi shifts aati rehti hain — refresh karo, filter badlo, ya Applications me apni requests dekho.'
          }
          actionLabel={hasMore ? 'Aur shifts load karo' : 'Refresh karo'}
          onAction={hasMore ? loadMore : load}
          secondaryActionLabel="Applications dekho"
          onSecondaryAction={() => navigation.navigate('Applications')}
        />
        {lastSwipe ? (
          <Button label="Aakhri card wapas lao (undo)" variant="ghost" icon="arrow-undo" onPress={undo} />
        ) : null}
      </View>
    );
  } else {
    body = (
      <View style={styles.deckWrap}>
        <SwipeDeck
          ref={topCardRef}
          shifts={visible.slice(index, index + 3)}
          width={cardWidth}
          height={cardHeight}
          onSwipe={(shift, action) => doSwipe(shift, action, true)}
          onPress={shift => navigation.navigate('ShiftDetail', { shiftId: shift.id })}
          onMenu={shift =>
            setSafetyTarget({
              userId: shift.employer_id,
              name: shift.employer_business_name || shift.employer_name || 'Employer',
              shiftId: shift.id,
            })
          }
        />
        <View style={styles.actions}>
          {actionButton(
            'Undo',
            'arrow-undo',
            discover.action.undo,
            52,
            undo,
            !lastSwipe || busy || lastSwipe.deckIndex !== index - 1,
          )}
          {actionButton('Pass', 'close', discover.action.pass, 66, () => flingTop('pass'), busy)}
          {actionButton('Super like', 'star', discover.action.super, 58, () => flingTop('super_like'), busy)}
          {actionButton('Apply', 'heart', discover.action.like, 72, () => flingTop('like'), busy)}
        </View>
        {isDesktop ? (
          <Text style={styles.hint}>
            Card drag karo ya keyboard: ← Pass · ↑ Super like · → Apply · U Undo · Enter Details
          </Text>
        ) : null}
      </View>
    );
  }

  return (
    <Screen
      width={isDesktop ? 'employer' : 'worker'}
      scroll={view === 'list'}
      contentStyle={styles.screenContent}>
      {header}
      {chips}
      {filterPanel}
      {body}
      <SafetyActions
        target={safetyTarget}
        onClose={() => setSafetyTarget(null)}
        onBlocked={userId => {
          setShifts(prev => prev.filter(s => s.employer_id !== userId));
          setIndex(i => Math.max(0, i));
          setLastSwipe(null);
        }}
      />
      {celebration ? (
        <MatchCelebration
          visible
          title="Match ho gaya!"
          subtitle="Employer ne tumhe accept kar liya hai. Chat me baat karo aur shift se pehle reconfirm karna mat bhoolna."
          leftName={user?.name || 'Tum'}
          leftPhotoUrl={user?.photo_url}
          rightName={
            celebration.shift.employer_business_name || celebration.shift.employer_name || 'Employer'
          }
          rightPhotoUrl={celebration.shift.employer_photo_url}
          shiftTitle={celebration.shift.title}
          shiftMeta={`${formatShiftDate(celebration.shift.date)} · ${formatTimeRange(celebration.shift.start_time, celebration.shift.end_time)} · ${celebration.shift.area} · ${formatINR(celebration.shift.pay_inr)}`}
          primaryLabel="Chat karo"
          onPrimary={() => {
            const matchId = celebration.matchId;
            setCelebration(null);
            if (matchId) {
              navigation.navigate('Chat', { matchId });
            }
          }}
          secondaryLabel="Aur shifts dekho"
          onSecondary={() => setCelebration(null)}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenContent: { paddingTop: spacing[2] },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[1], marginBottom: spacing[2] },
  headerText: { flex: 1 },
  headerTitle: { fontSize: 30, fontWeight: '800', letterSpacing: -0.7, color: colors.textPrimary },
  headerSubtitle: { ...typography.bodySmall, fontSize: 13, color: colors.textSecondary, fontWeight: '600' },
  countPill: {
    backgroundColor: palette.primary[50],
    borderRadius: borderRadius.full,
    paddingHorizontal: spacing[3],
    paddingVertical: 6,
  },
  countPillText: { fontSize: 13, fontWeight: '800', color: palette.primary[300] },
  filterDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: palette.error[600],
    borderWidth: 1.5,
    borderColor: colors.background,
  },
  chipScroll: { flexGrow: 0, marginBottom: spacing[3] },
  chipRow: { flexDirection: 'row', gap: spacing[2], paddingRight: spacing[4], paddingVertical: 2 },
  filterPanel: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius['2xl'],
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing[4],
    gap: spacing[3],
    marginBottom: spacing[3],
    ...createShadow(6, 0.08, 20, 3),
  },
  filterRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  flex: { flex: 1 },
  deckWrap: { alignItems: 'center', gap: spacing[3] },
  deckSkeleton: {
    backgroundColor: colors.surface,
    borderRadius: discover.cardRadius,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    ...createShadow(14, 0.14, 32, 8),
  },
  skeletonHero: { borderRadius: 0 },
  skeletonBody: { padding: spacing[5], gap: spacing[3] },
  actions: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'center',
    gap: spacing[4],
  },
  actionWrap: { alignItems: 'center', gap: 5 },
  actionButton: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    ...createShadow(8, 0.18, 20, 6),
  },
  actionPressed: { transform: [{ scale: 0.92 }], opacity: 0.92 },
  actionDisabled: { opacity: 0.38 },
  actionLabel: { fontSize: 11.5, fontWeight: '800', letterSpacing: 0.2 },
  hint: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    fontWeight: '600',
    textAlign: 'center',
    paddingHorizontal: spacing[4],
  },
  cardGrid: { gap: spacing[3], paddingBottom: spacing[6] },
  cardGridDesktop: { flexDirection: 'row', flexWrap: 'wrap' },
  gridCell: { width: '48.5%' },
  listActions: { flexDirection: 'row', gap: spacing[2], marginTop: spacing[2] },
});
