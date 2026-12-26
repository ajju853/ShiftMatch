import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { adminApi } from '../../api/admin';
import api from '../../api/client';
import { BarChart, KpiCard } from '../../components/ui/Charts';
import { Button } from '../../components/ui/Button';
import { Banner, CardSkeletonList, ErrorState } from '../../components/ui/Feedback';
import { Card, PageHeader, Screen, SectionHeader } from '../../components/ui/Screen';
import { Chip } from '../../components/ui/Select';
import { colors, spacing, typography } from '../../constants/theme';
import { useAsync } from '../../hooks/useAsync';
import { ScreenProps } from '../../navigation/types';
import { useAuthStore } from '../../store/authStore';
import { capabilitiesForAdmin } from '../../utils/capabilities';
import { formatINR } from '../../utils/format';

const pct = (value: number) => `${Math.round(value * 100)}%`;

/**
 * Admin overview (internal only): platform KPIs from /admin/metrics
 * (seed excluded by default; toggle for demo data), action queues,
 * real /health check — no invented system-health numbers.
 */
export const AdminOverviewScreen: React.FC<ScreenProps> = ({ navigation }) => {
  const [includeSeed, setIncludeSeed] = useState(false);
  const metrics = useAsync(() => adminApi.metrics(includeSeed), [includeSeed]);
  const health = useAsync(
    () => api.get<{ status: string; env: string }>('/health').then(r => r.data),
    [],
  );
  const m = metrics.data;

  return (
    <Screen
      width="admin"
      refreshing={metrics.isRefreshing}
      onRefresh={() => {
        metrics.reload();
        health.reload();
      }}>
      <PageHeader
        title="Platform Overview"
        subtitle="Internal admin — ye screen public nahi hai"
        right={
          <View style={styles.seedToggle}>
            <Chip
              label="Seed data shamil karo"
              selected={includeSeed}
              onPress={() => setIncludeSeed(!includeSeed)}
              accessibilityLabel="Seed demo data metrics me shamil karo"
            />
          </View>
        }
      />
      {includeSeed ? (
        <Banner tone="warning" message="Seed/demo data metrics me shamil hai — ye asal numbers nahi hain." />
      ) : null}

      {metrics.isLoading ? (
        <CardSkeletonList count={2} />
      ) : metrics.error ? (
        <ErrorState error={metrics.error} onRetry={metrics.reload} />
      ) : m ? (
        <>
          <View style={styles.kpiRow}>
            <KpiCard label="Workers" value={String(m.workers)} icon="people-outline" hint={`${m.active_workers} active`} onPress={() => navigation.navigate('AdminUsers')} />
            <KpiCard label="Employers" value={String(m.employers)} icon="business-outline" hint={`${m.active_employers} active`} onPress={() => navigation.navigate('AdminEmployers')} />
            <KpiCard label="Published shifts" value={String(m.published_shifts)} icon="briefcase-outline" hint={`${m.total_shifts} total shifts`} onPress={() => navigation.navigate('AdminShifts')} />
            <KpiCard label="Applications" value={String(m.applications)} icon="document-text-outline" hint={`${m.total_matches} matches`} />
            <KpiCard label="Open disputes" value={String(m.open_disputes)} icon="flag-outline" hint="Review ka wait kar rahe hain" onPress={() => navigation.navigate('AdminDisputes')} />
            <KpiCard label="Fee revenue (paid)" value={formatINR(m.fee_revenue_paid_inr)} icon="cash-outline" hint={`${formatINR(m.fee_revenue_pending_inr)} pending`} onPress={() => navigation.navigate('AdminFinance')} />
          </View>

          <SectionHeader title="Funnel aur quality" />
          <BarChart
            title="Conversion rates (%)"
            data={[
              { label: 'Match', value: Math.round(m.match_conversion * 100) },
              { label: 'Booking', value: Math.round(m.booking_conversion * 100) },
              { label: 'Completion', value: Math.round(m.completion_rate * 100) },
              { label: 'Cancel', value: Math.round(m.cancellation_rate * 100) },
            ]}
            valueSuffix="%"
            emptyMessage="Abhi funnel data nahi hai."
          />
          <View style={[styles.kpiRow, styles.kpiRowSpaced]}>
            <KpiCard label="Attended" value={String(m.attended)} icon="checkmark-circle-outline" hint="Attendance lagi shifts" />
            <KpiCard label="No-show" value={String(m.no_show)} icon="close-circle-outline" hint="Worker nahi aaya" />
            <KpiCard label="Cancelled matches" value={String(m.cancelled_matches)} icon="ban-outline" hint={`Cancellation rate ${pct(m.cancellation_rate)}`} />
            <KpiCard label="Total users" value={String(m.total_users)} icon="person-outline" hint="Worker + employer + admin" />
          </View>

          <SectionHeader title="Recent Alerts & action queues" />
          <View style={styles.queueRow}>
            <Button
              label={`Disputes review karo (${m.open_disputes} open)`}
              icon="flag-outline"
              onPress={() => navigation.navigate('AdminDisputes')}
              style={styles.flex}
            />
            <Button
              label="Employer verification"
              variant="secondary"
              icon="shield-checkmark-outline"
              onPress={() => navigation.navigate('AdminVerifications')}
              style={styles.flex}
            />
            <Button
              label="Shift moderation"
              variant="secondary"
              icon="eye-outline"
              onPress={() => navigation.navigate('AdminShifts')}
              style={styles.flex}
            />
          </View>
        </>
      ) : null}

      <SectionHeader title="Platform Health" />
      <Card>
        {health.isLoading ? (
          <Text style={styles.healthText}>Health check chal raha hai…</Text>
        ) : health.error ? (
          <Text style={[styles.healthText, styles.healthBad]}>
            API health check fail: {health.error.message}
          </Text>
        ) : (
          <Text style={[styles.healthText, styles.healthGood]}>
            API status: {health.data?.status} · env: {health.data?.env} (asal /health response)
          </Text>
        )}
      </Card>
    </Screen>
  );
};

/** Reports: derived from metrics only — no invented exports. */
export const AdminReportsScreen: React.FC<ScreenProps> = ({ navigation }) => {
  const [includeSeed, setIncludeSeed] = useState(false);
  const metrics = useAsync(() => adminApi.metrics(includeSeed), [includeSeed]);
  const m = metrics.data;
  return (
    <Screen width="admin" refreshing={metrics.isRefreshing} onRefresh={metrics.reload}>
      <PageHeader
        title="Reports"
        subtitle="Metrics se derived — date-range/CSV export abhi backend me nahi hai"
        right={
          <Chip
            label="Seed shamil karo"
            selected={includeSeed}
            onPress={() => setIncludeSeed(!includeSeed)}
            accessibilityLabel="Seed demo data shamil karo"
          />
        }
      />
      {metrics.isLoading ? (
        <CardSkeletonList count={2} />
      ) : metrics.error ? (
        <ErrorState error={metrics.error} onRetry={metrics.reload} />
      ) : m ? (
        <>
          <View style={styles.kpiRow}>
            <KpiCard label="Fee revenue total" value={formatINR(m.fee_revenue_total_inr)} icon="cash-outline" hint="Paid + pending" />
            <KpiCard label="Fee paid" value={formatINR(m.fee_revenue_paid_inr)} icon="checkmark-circle-outline" />
            <KpiCard label="Fee pending" value={formatINR(m.fee_revenue_pending_inr)} icon="hourglass-outline" />
            <KpiCard label="Match conversion" value={pct(m.match_conversion)} icon="stats-chart-outline" hint="Applications → matches" />
          </View>
          <SectionHeader title="Volume" />
          <BarChart
            title="Platform volume"
            data={[
              { label: 'Workers', value: m.workers },
              { label: 'Employers', value: m.employers },
              { label: 'Shifts', value: m.total_shifts },
              { label: 'Applications', value: m.applications },
              { label: 'Matches', value: m.total_matches },
            ]}
            emptyMessage="Abhi data nahi hai."
          />
          <Banner
            tone="info"
            message="Date-range reports aur CSV export backend me abhi nahi hain — ye screen sirf asal metrics dikhati hai, andaz ke numbers nahi."
          />
          <Button
            label="Finance dekho"
            variant="secondary"
            onPress={() => navigation.navigate('AdminFinance')}
            style={styles.reportButton}
          />
        </>
      ) : null}
    </Screen>
  );
};

/** Admin settings: capability structure (honest), session, logout. */
export const AdminSettingsScreen: React.FC<ScreenProps> = ({ navigation }) => {
  const user = useAuthStore(s => s.user);
  const logout = useAuthStore(s => s.logout);
  const capabilities = capabilitiesForAdmin();
  return (
    <Screen width="admin">
      <PageHeader title="Admin Settings" subtitle="Internal access aur capabilities" />
      <Card>
        <Text style={styles.settingsTitle}>Tumhara access</Text>
        <Text style={styles.settingsBody}>
          {user?.name || 'Admin'} · {user?.phone} · role: admin (internal, server-assigned).
          Admin kabhi public signup se nahi banta.
        </Text>
        <Text style={styles.settingsTitle}>Capabilities</Text>
        <Text style={styles.settingsBody}>
          Abhi backend me ek hi admin role hai (poora access). Support / Finance /
          Security sub-permissions design ho chuki hain aur UI capability-based hai,
          par server-side enforcement abhi nahi hai — isliye ye screen jhootha
          least-privilege daava nahi karti.
        </Text>
        <View style={styles.capWrap}>
          {capabilities.map(cap => (
            <Chip key={cap} label={cap} selected onPress={() => undefined} accessibilityLabel={`Capability ${cap}`} />
          ))}
        </View>
      </Card>
      <View style={styles.queueRow}>
        <Button
          label="Audit logs"
          variant="secondary"
          icon="list-outline"
          onPress={() => navigation.navigate('AdminAudit')}
          style={styles.flex}
        />
        <Button
          label="Logout"
          variant="destructive"
          icon="log-out-outline"
          onPress={logout}
          style={styles.flex}
        />
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  seedToggle: { flexDirection: 'row' },
  kpiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[3] },
  kpiRowSpaced: { marginTop: spacing[3] },
  queueRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[3], marginTop: spacing[4] },
  flex: { flex: 1, minWidth: 180 },
  healthText: { ...typography.body, color: colors.textPrimary },
  healthGood: { color: colors.successDark, fontWeight: '600' },
  healthBad: { color: colors.errorDark, fontWeight: '600' },
  reportButton: { alignSelf: 'flex-start', marginTop: spacing[2] },
  settingsTitle: { ...typography.h5, fontSize: 16, color: colors.textPrimary, marginTop: spacing[3], marginBottom: spacing[1] },
  settingsBody: { ...typography.body, color: colors.textSecondary },
  capWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2], marginTop: spacing[3] },
});
