import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { shiftsApi } from '../../api/shifts';
import { ShiftCard } from '../../components/domain/cards';
import { Button } from '../../components/ui/Button';
import { CardSkeletonList, EmptyState, ErrorState } from '../../components/ui/Feedback';
import { PageHeader, Screen } from '../../components/ui/Screen';
import { SegmentedControl } from '../../components/ui/Select';
import { SearchInput } from '../../components/ui/TextField';
import { spacing } from '../../constants/theme';
import { useAsync } from '../../hooks/useAsync';
import { useResponsive } from '../../hooks/useResponsive';
import { ScreenProps } from '../../navigation/types';
import { daysUntilIST } from '../../utils/format';

type Tab = 'active' | 'past' | 'cancelled';

/** Employer shift management list (SCR-012). */
export default function ShiftsScreen({ navigation }: ScreenProps) {
  const { isDesktop } = useResponsive();
  const [tab, setTab] = useState<Tab>('active');
  const [search, setSearch] = useState('');
  const { data, error, isLoading, isRefreshing, reload } = useAsync(
    () => shiftsApi.mine({ limit: 200 }),
    [],
  );
  const all = data?.items ?? [];
  const active = all.filter(s => s.status === 'open' && daysUntilIST(s.date) >= 0);
  const past = all.filter(s => s.status !== 'cancelled' && daysUntilIST(s.date) < 0);
  const cancelled = all.filter(s => s.status === 'cancelled' || s.status === 'hidden');
  const base = tab === 'active' ? active : tab === 'past' ? past : cancelled;
  const q = search.trim().toLowerCase();
  const visible = q
    ? base.filter(s => s.title.toLowerCase().includes(q) || s.area.toLowerCase().includes(q))
    : base;

  return (
    <Screen width="employer" refreshing={isRefreshing} onRefresh={reload}>
      <PageHeader
        title="My Shifts"
        subtitle={`${active.length} active · ${all.length} total`}
        right={
          <Button label="Shift post karo" icon="add" onPress={() => navigation.navigate('ShiftForm')} />
        }
      />
      <SearchInput
        value={search}
        onChangeText={setSearch}
        placeholder="Shift title ya area search karo"
        accessibilityLabel="Shifts search karo"
        style={styles.search}
      />
      <SegmentedControl
        accessibilityLabel="Shift status"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'active', label: 'Active', count: active.length },
          { value: 'past', label: 'Past', count: past.length },
          { value: 'cancelled', label: 'Cancelled/Hidden', count: cancelled.length },
        ]}
      />
      <View style={styles.body}>
        {isLoading ? (
          <CardSkeletonList />
        ) : error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : visible.length === 0 ? (
          <EmptyState
            icon="briefcase-outline"
            title={tab === 'active' ? 'Abhi koi active shift nahi' : 'Is list me kuch nahi'}
            message={
              tab === 'active'
                ? 'Pehli shift post karo — fee sirf worker ke aane par lagti hai.'
                : 'Doosra tab dekho ya nayi shift post karo.'
            }
            actionLabel="Shift post karo"
            onAction={() => navigation.navigate('ShiftForm')}
          />
        ) : (
          <View style={[styles.grid, isDesktop && styles.gridDesktop]}>
            {visible.map(shift => (
              <View key={shift.id} style={isDesktop ? styles.cell : undefined}>
                <ShiftCard
                  shift={shift}
                  showStatus
                  onPress={() => navigation.navigate('ShiftManage', { shiftId: shift.id })}
                  footer={
                    <View style={styles.cardActions}>
                      <Button
                        label="Manage karo"
                        size="sm"
                        onPress={() => navigation.navigate('ShiftManage', { shiftId: shift.id })}
                        style={styles.flex}
                      />
                      <Button
                        label="Duplicate"
                        variant="secondary"
                        size="sm"
                        icon="copy-outline"
                        onPress={() =>
                          navigation.navigate('ShiftForm', { duplicateShiftId: shift.id })
                        }
                        style={styles.flex}
                      />
                    </View>
                  }
                />
              </View>
            ))}
          </View>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { marginBottom: spacing[3] },
  body: { marginTop: spacing[4] },
  grid: { gap: spacing[3] },
  gridDesktop: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '48.5%' },
  cardActions: { flexDirection: 'row', gap: spacing[2], marginTop: spacing[2] },
  flex: { flex: 1 },
});
