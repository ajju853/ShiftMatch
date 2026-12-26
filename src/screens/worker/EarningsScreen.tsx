import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { matchesApi } from '../../api/matches';
import { BarChart, KpiCard } from '../../components/ui/Charts';
import { Banner, CardSkeletonList, EmptyState, ErrorState } from '../../components/ui/Feedback';
import { Card, PageHeader, Screen, SectionHeader } from '../../components/ui/Screen';
import { borderRadius, colors, palette, spacing, typography } from '../../constants/theme';
import { useAsync } from '../../hooks/useAsync';
import { ScreenProps } from '../../navigation/types';
import { earningsFromMatches, formatINR, formatShiftDate } from '../../utils/format';

/**
 * Earnings (SCR-011): recorded shift-pay history from attended matches.
 * Honest labelling: wages are paid directly by the employer; the platform
 * holds no money, so there is no fake pending/paid split or trend %.
 */
export default function EarningsScreen({ navigation }: ScreenProps) {
  const { data, error, isLoading, isRefreshing, reload } = useAsync(
    () => matchesApi.mine({ limit: 200 }),
    [],
  );
  const earnings = data ? earningsFromMatches(data.items) : null;

  // Real monthly bars from attended rows (last 6 months present in data).
  const byMonth = new Map<string, number>();
  earnings?.rows.forEach(row => {
    const key = row.date.slice(0, 7);
    byMonth.set(key, (byMonth.get(key) ?? 0) + row.payInr);
  });
  const monthBars = Array.from(byMonth.entries())
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .slice(-6)
    .map(([key, value]) => {
      const [y, m] = key.split('-').map(Number);
      const label = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-IN', {
        month: 'short',
        timeZone: 'UTC',
      });
      return { label, value };
    });

  return (
    <Screen width="worker" refreshing={isRefreshing} onRefresh={reload}>
      <PageHeader
        title="Meri earnings"
        subtitle="Complete shifts ka recorded pay"
        onBack={navigation.canGoBack ? navigation.goBack : undefined}
      />
      {isLoading ? (
        <CardSkeletonList />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : earnings ? (
        <>
          <View style={styles.hero}>
            <Text style={styles.heroLabel}>Total recorded shift pay</Text>
            <Text style={styles.heroValue}>{formatINR(earnings.totalRecordedInr)}</Text>
            <Text style={styles.heroHint}>
              {earnings.shiftsAttended} shift{earnings.shiftsAttended === 1 ? '' : 's'} complete ·
              is mahine {formatINR(earnings.thisMonthInr)}
            </Text>
          </View>
          <Banner
            tone="info"
            message="Paisa employer seedha tumhe deta hai — ShiftMatch tumhara paisa nahi rakhta. Ye sirf complete shifts ke pay ka record hai, payment receipt nahi. Payment na mile to dispute banao."
          />
          <View style={styles.kpiRow}>
            <KpiCard
              label="Is mahine"
              value={formatINR(earnings.thisMonthInr)}
              icon="calendar-outline"
              hint="Complete shifts ka pay"
            />
            <KpiCard
              label="Shifts complete"
              value={String(earnings.shiftsAttended)}
              icon="checkmark-circle-outline"
              hint="Attendance lagi hui shifts"
            />
          </View>

          {monthBars.length > 1 ? (
            <>
              <SectionHeader title="Mahine ke hisaab se" />
              <BarChart
                title="Recorded pay (₹)"
                data={monthBars}
                emptyMessage="Abhi chart ke liye data nahi hai."
              />
            </>
          ) : null}

          <SectionHeader title="History" />
          {earnings.rows.length === 0 ? (
            <EmptyState
              icon="cash-outline"
              title="Abhi koi complete shift nahi"
              message="Shift complete hogi aur attendance lagegi, to uska pay yahan record hoga."
              actionLabel="Shifts dekho"
              onAction={() => navigation.navigate('Discover')}
            />
          ) : (
            <View style={styles.list}>
              {earnings.rows.map(row => (
                <Card key={row.matchId} style={styles.row}>
                  <View style={styles.rowIcon}>
                    <Ionicons name="checkmark-circle" size={20} color={colors.successDark} />
                  </View>
                  <View style={styles.rowText}>
                    <Text style={styles.rowTitle} numberOfLines={1}>
                      {row.title}
                    </Text>
                    <Text style={styles.rowMeta}>{formatShiftDate(row.date)} · attendance lagi</Text>
                  </View>
                  <Text style={styles.rowPay}>{formatINR(row.payInr)}</Text>
                </Card>
              ))}
            </View>
          )}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: palette.navy[900],
    borderRadius: borderRadius.xl,
    padding: spacing[6],
    marginBottom: spacing[4],
    gap: 4,
  },
  heroLabel: {
    ...typography.bodySmall,
    fontWeight: '700',
    color: colors.sidebarText,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  heroValue: { fontSize: 38, fontWeight: '800', color: colors.textInverse, letterSpacing: -0.5 },
  heroHint: { ...typography.body, color: colors.sidebarText },
  kpiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[3] },
  list: { gap: spacing[2] },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.successBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1, gap: 1 },
  rowTitle: { ...typography.body, fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  rowMeta: { ...typography.bodySmall, color: colors.textSecondary },
  rowPay: { fontSize: 16, fontWeight: '700', color: colors.successDark },
});
