import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { ApiError, apiErrorMessage, toApiError } from '../../api/client';
import { shiftsApi } from '../../api/shifts';
import { ShiftCard } from '../../components/domain/cards';
import { SwipeCard } from '../../components/swipe/SwipeCard';
import { Button } from '../../components/ui/Button';
import { Banner, CardSkeletonList, EmptyState, ErrorState, useToast } from '../../components/ui/Feedback';
import { PageHeader, Screen } from '../../components/ui/Screen';
import { Chip, SegmentedControl } from '../../components/ui/Select';
import { SearchInput } from '../../components/ui/TextField';
import { colors, palette, spacing, typography } from '../../constants/theme';
import { useResponsive } from '../../hooks/useResponsive';
import { ScreenProps } from '../../navigation/types';
import { Shift, ShiftCategory, SwipeAction } from '../../types/api';
import { Haptics } from '../../utils/haptics';
import { CATEGORY_LABEL } from '../../utils/status';

type SortKey = 'score' | 'pay' | 'date';
type ViewMode = 'swipe' | 'list';

/**
 * Discover (SCR-005/007): swipe deck (preserved animation) + list view,
 * category/area filters (server-side), search + sort (client-side over the
 * fetched page, labelled). Like = application, never promised as booking.
 */
export default function DiscoverScreen({ navigation, params }: ScreenProps) {
  const toast = useToast();
  const { isDesktop } = useResponsive();
  const [view, setView] = useState<ViewMode>('swipe');
  const [category, setCategory] = useState<ShiftCategory | null>(
    (params.category as ShiftCategory) || null,
  );
  const [area, setArea] = useState('');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortKey>('score');
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [total, setTotal] = useState(0);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  const [appliedIds, setAppliedIds] = useState<Record<string, string>>({});
  const loadId = useRef(0);

  const load = useCallback(async () => {
    const id = ++loadId.current;
    setLoading(true);
    setError(null);
    try {
      const page = await shiftsApi.feed({
        category: category ?? undefined,
        area: area.trim() || undefined,
        limit: 50,
      });
      if (loadId.current === id) {
        setShifts(page.items);
        setTotal(page.total);
        setIndex(0);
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
  }, [category, area]);

  useEffect(() => {
    load();
  }, [load]);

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

  const doSwipe = async (shift: Shift, action: SwipeAction) => {
    if (busy) {
      return;
    }
    setBusy(true);
    try {
      const result = await shiftsApi.swipe(shift.id, action);
      if (action === 'pass') {
        toast('Pass kar diya — ye shift dobara nahi dikhegi', 'info');
      } else if (result.match_status === 'pending_employer') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setAppliedIds(prev => ({ ...prev, [shift.id]: result.match_id ?? '' }));
        toast('Request bhej di! Employer accept kare to match hoga — abhi booking nahi hai.');
      } else if (result.match_status) {
        toast(`Status: ${result.match_status}`);
      }
      if (view === 'swipe') {
        setIndex(i => i + 1);
      }
    } catch (e) {
      toast(apiErrorMessage(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const actionButton = (
    label: string,
    icon: string,
    bg: string,
    fg: string,
    action: SwipeAction,
    big = false,
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: busy || !current }}
      disabled={busy || !current}
      onPress={() => current && doSwipe(current, action)}
      style={({ pressed }) => [
        styles.actionButton,
        big && styles.actionButtonBig,
        { backgroundColor: bg },
        pressed && styles.pressed,
        (busy || !current) && styles.actionDisabled,
      ]}>
      <Ionicons name={icon} size={big ? 30 : 26} color={fg} />
      <Text style={[styles.actionLabel, { color: fg }]}>{label}</Text>
    </Pressable>
  );

  return (
    <Screen width={isDesktop ? 'employer' : 'worker'}>
      <PageHeader
        title="Discover shifts"
        subtitle={
          loading
            ? 'Tumhare sheher ki open shifts'
            : `${total} open shift${total === 1 ? '' : 's'} · like = application, booking employer ke accept ke baad`
        }
      />

      <SearchInput
        value={search}
        onChangeText={setSearch}
        placeholder="Title, area, skill ya employer search karo"
        accessibilityLabel="Shifts search karo"
        style={styles.search}
      />
      <View style={styles.chipRow}>
        <Chip label="Sab" selected={category === null} onPress={() => setCategory(null)} />
        {(Object.keys(CATEGORY_LABEL) as ShiftCategory[]).map(cat => (
          <Chip
            key={cat}
            label={CATEGORY_LABEL[cat]}
            selected={category === cat}
            onPress={() => setCategory(category === cat ? null : cat)}
          />
        ))}
      </View>
      <View style={styles.controlsRow}>
        <SegmentedControl
          accessibilityLabel="View chuno"
          value={view}
          onChange={setView}
          options={[
            { value: 'swipe', label: 'Swipe' },
            { value: 'list', label: 'List' },
          ]}
        />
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
      </View>
      <View style={styles.areaRow}>
        <Text style={styles.areaLabel}>Area filter:</Text>
        <View style={styles.areaSearch}>
          <SearchInput
            value={area}
            onChangeText={setArea}
            placeholder="jaise Baner"
            accessibilityLabel="Area se filter karo"
          />
        </View>
      </View>

      {loading ? (
        <CardSkeletonList count={2} />
      ) : error ? (
<ErrorState error={error} onRetry={load} />
      ) : visible.length === 0 ? (
        <EmptyState
          icon="search-outline"
          title="Is filter me koi shift nahi"
          message="Category/area/search badal kar dekho, ya filter saaf karke sab shifts dekho."
          actionLabel="Filter saaf karo"
          onAction={() => {
            setCategory(null);
            setArea('');
            setSearch('');
          }}
        />
      ) : view === 'list' ? (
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
                        onPress={() => doSwipe(shift, 'pass')}
                        style={styles.flex}
                      />
                      <Button
                        label="Apply karo"
                        size="sm"
                        disabled={busy}
                        onPress={() => doSwipe(shift, 'like')}
                        style={styles.flex}
                      />
                    </View>
                  )
                }
              />
            </View>
          ))}
        </View>
      ) : !current ? (
        <EmptyState
          icon="checkmark-circle-outline"
          title="Sab shifts dekh li!"
          message="Is filter ki saari shifts ho gayi. Nayi shifts aati rehti hain — thodi der baad refresh karo ya filter badlo."
          actionLabel="Refresh karo"
          onAction={load}
        />
      ) : (
        <View style={styles.deckWrap}>
          <Text style={styles.deckCount} accessibilityLabel={`Shift ${index + 1} of ${visible.length}`}>
            {index + 1} / {visible.length}
          </Text>
          <SwipeCard
            shift={current}
            onSwipeLeft={() => doSwipe(current, 'pass')}
            onSwipeRight={() => doSwipe(current, 'like')}
            onSwipeUp={() => doSwipe(current, 'super_like')}
            onPress={() => navigation.navigate('ShiftDetail', { shiftId: current.id })}
          />
          <View style={styles.actions}>
            {actionButton('Pass', 'close', palette.error[50], colors.errorDark, 'pass')}
            {actionButton('Super like', 'star', palette.primary[50], colors.primary, 'super_like', true)}
            {actionButton('Apply', 'heart', colors.successBackground, colors.successDark, 'like')}
          </View>
          <Button
            label="Details dekho"
            variant="ghost"
            onPress={() => navigation.navigate('ShiftDetail', { shiftId: current.id })}
          />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { marginBottom: spacing[3] },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2], marginBottom: spacing[3] },
  controlsRow: { gap: spacing[2], marginBottom: spacing[3] },
  areaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], marginBottom: spacing[4] },
  areaLabel: { ...typography.body, fontWeight: '600', color: colors.textPrimary },
  areaSearch: { flex: 1 },
  cardGrid: { gap: spacing[3] },
  cardGridDesktop: { flexDirection: 'row', flexWrap: 'wrap' },
  gridCell: { width: '48.5%' },
  listActions: { flexDirection: 'row', gap: spacing[2], marginTop: spacing[2] },
  flex: { flex: 1 },
  deckWrap: { alignItems: 'center', gap: spacing[4] },
  deckCount: { ...typography.bodySmall, fontWeight: '600', color: colors.textSecondary },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[5],
  },
  actionButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    borderWidth: 1,
    borderColor: colors.border,
  },
  actionButtonBig: { width: 84, height: 84, borderRadius: 42 },
  actionLabel: { fontSize: 11, fontWeight: '700' },
  actionDisabled: { opacity: 0.45 },
  pressed: { opacity: 0.85 },
});
