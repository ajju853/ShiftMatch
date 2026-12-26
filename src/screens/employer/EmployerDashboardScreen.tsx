import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { billingApi } from '../../api/billing';
import { matchesApi } from '../../api/matches';
import { notificationsApi } from '../../api/notifications';
import { shiftsApi } from '../../api/shifts';
import { ShiftCard } from '../../components/domain/cards';
import { BarChart, KpiCard } from '../../components/ui/Charts';
import { Button } from '../../components/ui/Button';
import { Banner, CardSkeletonList, EmptyState, ErrorState } from '../../components/ui/Feedback';
import { Card, PageHeader, Screen, SectionHeader } from '../../components/ui/Screen';
import { colors, spacing, typography } from '../../constants/theme';
import { useAsync } from '../../hooks/useAsync';
import { useResponsive } from '../../hooks/useResponsive';
import { ScreenProps } from '../../navigation/types';
import { useAuthStore } from '../../store/authStore';
import { daysUntilIST, formatINR, formatRelative, todayIST } from '../../utils/format';

/**
 * Employer dashboard: real KPIs from own shifts/matches/fees, activity from
 * real notifications, upcoming shifts, quick actions. No invented trends —
 * chart bars are actual applications per day from match timestamps.
 */
export default function EmployerDashboardScreen({ navigation }: ScreenProps) {
  const user = useAuthStore(s => s.user);
  const { isDesktop } = useResponsive();
  const shifts = useAsync(() => shiftsApi.mine({ limit: 200 }), []);
  const matches = useAsync(() => matchesApi.mine({ limit: 200 }), []);
  const fees = useAsync(() => billingApi.feesSummary(), []);
  const activity = useAsync(() => notificationsApi.list({ limit: 6 }), []);

  const allShifts = shifts.data?.items ?? [];
  const allMatches = matches.data?.items ?? [];
  const activeShifts = allShifts.filter(s => s.status === 'open' && daysUntilIST(s.date) >= 0);
  const pendingApplicants = allMatches.filter(m => m.status === 'pending_employer');
  const confirmed = allMatches.filter(m => m.status === 'confirmed' || m.status === 'matched');
  const attended = allMatches.filter(m => m.status === 'attended').length;
  const noShow = allMatches.filter(m => m.status === 'no_show').length;
  const attendanceRate =
    attended + noShow > 0 ? `${Math.round((attended / (attended + noShow)) * 100)}%` : '—';
  const upcoming = [...activeShifts]
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .slice(0, 4);

  // Applications per day, last 7 IST days (real match created_at).
  const dayBars = Array.from({ length: 7 }).map((_, i) => {
    const date = new Date(Date.now() - (6 - i) * 86400000);
    const key = todayIST(date);
    const label = date.toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'Asia/Kolkata' });
    const value = allMatches.filter(m => todayIST(new Date(m.created_at)) === key).length;
    return { label, value };
  });

  const loading = shifts.isLoading || matches.isLoading;
  const firstError = shifts.error ?? matches.error;

  return (
    <Screen
      width="employer"
      refreshing={shifts.isRefreshing || matches.isRefreshing}
      onRefresh={() => {
        shifts.reload();
        matches.reload();
        fees.reload();
        activity.reload();
      }}>
      <PageHeader
        title={`Good morning, ${user?.business_name || user?.name || 'Employer'}`}
        subtitle="Aaj ki hiring ek nazar me"
        right={
          <Button
            label="Shift post karo"
            icon="add"
            onPress={() => navigation.navigate('ShiftForm')}
          />
        }
      />

      {user && !user.is_verified ? (
        <Banner
          tone="warning"
          message="Verification pending hai — admin review ke baad verified badge milega. Tab tak shift post kar sakte ho."
        />
      ) : null}

      {loading ? (
        <CardSkeletonList count={2} />
      ) : firstError ? (
        <ErrorState
          error={firstError}
          onRetry={() => {
            shifts.reload();
            matches.reload();
          }}
        />
      ) : (
        <>
          <View style={styles.kpiRow}>
            <KpiCard
              label="Active shifts"
              value={String(activeShifts.length)}
              icon="briefcase-outline"
              hint="Open aur aane wali shifts"
              onPress={() => navigation.navigate('Shifts')}
            />
            <KpiCard
              label="Pending applicants"
              value={String(pendingApplicants.length)}
              icon="people-outline"
              hint="Jawab ka wait kar rahe hain"
              onPress={() => navigation.navigate('Applicants')}
            />
            <KpiCard
              label="Confirmed workers"
              value={String(confirmed.length)}
              icon="checkmark-circle-outline"
              hint={`Attendance rate ${attendanceRate}`}
              onPress={() => navigation.navigate('Schedule')}
            />
            <KpiCard
              label="Fee dena baki"
              value={formatINR(fees.data?.total_owed_inr ?? 0)}
              icon="receipt-outline"
              hint={
                (fees.data?.total_held_inr ?? 0) > 0
                  ? `${formatINR(fees.data!.total_held_inr)} contest par hold hai`
                  : 'Attendance par hi fee lagti hai'
              }
              onPress={() => navigation.navigate('Billing')}
            />
          </View>

          <View style={styles.quickRow}>
            <Button
              label="Create shift"
              icon="add-circle-outline"
              onPress={() => navigation.navigate('ShiftForm')}
              style={styles.flex}
            />
            <Button
              label="Applicants dekho"
              variant="secondary"
              icon="people-outline"
              onPress={() => navigation.navigate('Applicants')}
              style={styles.flex}
            />
            {isDesktop ? (
              <Button
                label="Schedule"
                variant="secondary"
                icon="calendar-outline"
                onPress={() => navigation.navigate('Schedule')}
                style={styles.flex}
              />
            ) : null}
          </View>

          <View style={[styles.columns, isDesktop && styles.columnsDesktop]}>
            <View style={styles.columnMain}>
              <SectionHeader
                title="Upcoming shifts"
                actionLabel="Sab shifts"
                onAction={() => navigation.navigate('Shifts')}
              />
              {upcoming.length === 0 ? (
                <EmptyState
                  icon="briefcase-outline"
                  title="Abhi koi active shift nahi"
                  message="Pehli shift post karo — Pune ke workers ko feed me dikhegi. Fee sirf worker ke aane par lagti hai."
                  actionLabel="Shift post karo"
                  onAction={() => navigation.navigate('ShiftForm')}
                />
              ) : (
                <View style={styles.list}>
                  {upcoming.map(shift => (
                    <ShiftCard
                      key={shift.id}
                      shift={shift}
                      showStatus
                      onPress={() => navigation.navigate('ShiftManage', { shiftId: shift.id })}
                    />
                  ))}
                </View>
              )}
              {isDesktop ? (
                <>
                  <SectionHeader title="Applications — pichle 7 din" />
                  <BarChart
                    title="Roz kitni applications aayi"
                    data={dayBars}
                    emptyMessage="Pichle 7 din me koi application nahi aayi."
                  />
                </>
              ) : null}
            </View>

            <View style={styles.columnSide}>
              <SectionHeader
                title="Recent activity"
                actionLabel="Notifications"
                onAction={() => navigation.navigate('Notifications')}
              />
              <Card>
                {activity.isLoading ? (
                  <Text style={styles.activityHint}>Load ho raha hai…</Text>
                ) : activity.error ? (
                  <Text style={styles.activityHint}>Activity load nahi hui.</Text>
                ) : (activity.data?.items.length ?? 0) === 0 ? (
                  <Text style={styles.activityHint}>
                    Abhi koi activity nahi. Naya applicant, booking ya fee aate hi yahan dikhega.
                  </Text>
                ) : (
                  activity.data!.items.map(item => (
                    <Pressable
                      key={item.id}
                      accessibilityRole="button"
                      accessibilityLabel={`${item.title}. ${item.body}`}
                      onPress={() => navigation.navigate('Notifications')}
                      style={({ pressed }) => [styles.activityRow, pressed && styles.pressed]}>
                      <View style={styles.activityIcon}>
                        <Ionicons name="notifications-outline" size={16} color={colors.primary} />
                      </View>
                      <View style={styles.activityText}>
                        <Text style={styles.activityTitle} numberOfLines={1}>
                          {item.title}
                        </Text>
                        <Text style={styles.activityHint} numberOfLines={2}>
                          {item.body}
                        </Text>
                        <Text style={styles.activityTime}>{formatRelative(item.created_at)}</Text>
                      </View>
                    </Pressable>
                  ))
                )}
              </Card>
            </View>
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  kpiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[3] },
  quickRow: { flexDirection: 'row', gap: spacing[3], marginTop: spacing[4] },
  flex: { flex: 1 },
  columns: { gap: spacing[2] },
  columnsDesktop: { flexDirection: 'row', gap: spacing[6], alignItems: 'flex-start' },
  columnMain: { flex: 1.6 },
  columnSide: { flex: 1 },
  list: { gap: spacing[3] },
  activityRow: {
    flexDirection: 'row',
    gap: spacing[3],
    paddingVertical: spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    minHeight: 56,
  },
  activityIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.chipBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityText: { flex: 1, gap: 1 },
  activityTitle: { ...typography.body, fontWeight: '600', color: colors.textPrimary },
  activityHint: { ...typography.body, color: colors.textSecondary },
  activityTime: { ...typography.bodySmall, color: colors.textTertiary },
  pressed: { opacity: 0.8 },
});
