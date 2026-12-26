import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { apiErrorMessage } from '../../api/client';
import { matchesApi } from '../../api/matches';
import { shiftsApi } from '../../api/shifts';
import { CandidateCard } from '../../components/domain/cards';
import { Avatar } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { CardSkeletonList, EmptyState, ErrorState, useToast } from '../../components/ui/Feedback';
import { Card, PageHeader, Screen, SectionHeader } from '../../components/ui/Screen';
import { Chip, Select } from '../../components/ui/Select';
import { colors, spacing, typography } from '../../constants/theme';
import { useAsync } from '../../hooks/useAsync';
import { ScreenProps } from '../../navigation/types';
import { Candidate } from '../../types/api';
import { daysUntilIST, formatShiftDate } from '../../utils/format';

/**
 * Applicants across shifts: pick a shift, review its public-profile
 * candidates, accept (standby-aware) / reject. Phone only after accept.
 */
export default function ApplicantsScreen({ navigation }: ScreenProps) {
  const toast = useToast();
  const shiftsQuery = useAsync(() => shiftsApi.mine({ limit: 200 }), []);
  const openShifts = (shiftsQuery.data?.items ?? []).filter(
    s => s.status === 'open' && daysUntilIST(s.date) >= 0,
  );
  const [selectedShiftId, setSelectedShiftId] = useState<string | null>(null);
  const activeShiftId = selectedShiftId ?? openShifts[0]?.id ?? null;
  const [busyId, setBusyId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const toggleCompare = (matchId: string) =>
    setCompareIds(prev =>
      prev.includes(matchId)
        ? prev.filter(id => id !== matchId)
        : prev.length >= 3
          ? prev
          : [...prev, matchId],
    );

  const candidatesQuery = useAsync(
    () =>
      activeShiftId
        ? shiftsApi.candidates(activeShiftId, { limit: 100 })
        : Promise.resolve({ items: [] as Candidate[], total: 0 }),
    [activeShiftId],
  );
  const pending = (candidatesQuery.data?.items ?? []).filter(c => c.status === 'pending_employer');
  const standby = (candidatesQuery.data?.items ?? []).filter(c => c.status === 'standby');

  const act = async (candidate: Candidate, action: 'accept' | 'reject') => {
    setBusyId(candidate.match_id);
    try {
      if (action === 'accept') {
        const result = await matchesApi.accept(candidate.match_id);
        toast(
          result.status === 'standby'
            ? 'Slots full — worker standby me gaya.'
            : 'Match ho gaya! Chat khul gaya hai.',
        );
      } else {
        await matchesApi.reject(candidate.match_id);
        toast('Reject kar diya.');
      }
      candidatesQuery.reload();
      shiftsQuery.reload();
    } catch (e) {
      toast(apiErrorMessage(e), 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Screen width="employer" refreshing={shiftsQuery.isRefreshing} onRefresh={shiftsQuery.reload}>
      <PageHeader
        title="Applicants"
        subtitle="Public profile hi dikhta hai — phone accept ke baad"
      />
      {shiftsQuery.isLoading ? (
        <CardSkeletonList />
      ) : shiftsQuery.error ? (
        <ErrorState error={shiftsQuery.error} onRetry={shiftsQuery.reload} />
      ) : openShifts.length === 0 ? (
        <EmptyState
          icon="people-outline"
          title="Koi active shift nahi"
          message="Shift post karo, applicants yahan score ke hisaab se dikhenge."
          actionLabel="Shift post karo"
          onAction={() => navigation.navigate('ShiftForm')}
        />
      ) : (
        <>
          <Select
            label="Shift chuno"
            value={activeShiftId}
            onChange={setSelectedShiftId}
            options={openShifts.map(s => ({
              value: s.id,
              label: `${s.title} · ${formatShiftDate(s.date)} · ${s.slots_filled}/${s.slots} bhare`,
            }))}
          />
          <SectionHeader title={`Pending applicants (${pending.length})`} />
          {candidatesQuery.isLoading ? (
            <CardSkeletonList count={2} />
          ) : candidatesQuery.error ? (
            <ErrorState error={candidatesQuery.error} onRetry={candidatesQuery.reload} />
          ) : pending.length === 0 && standby.length === 0 ? (
            <EmptyState
              icon="hourglass-outline"
              title="Is shift par abhi koi applicant nahi"
              message="Worker apply karte hi yahan dikhega aur notification bhi aayegi."
            />
          ) : (
            <View style={styles.list}>
              {compareIds.length >= 2 ? (
                <Card>
                  <Text style={styles.compareTitle}>
                    Worker comparison ({compareIds.length}) — sirf public profile
                  </Text>
                  <View style={styles.compareRow}>
                    {pending
                      .filter(c => compareIds.includes(c.match_id))
                      .map(c => (
                        <View key={c.match_id} style={styles.compareCol}>
                          <Avatar name={c.worker.name} photoUrl={c.worker.photo_url} size={44} />
                          <Text style={styles.compareName} numberOfLines={1}>
                            {c.worker.name || 'Worker'}
                          </Text>
                          <Text style={styles.note}>Match {Math.round(c.score)}%</Text>
                          <Text style={styles.note}>
                            Rating{' '}
                            {c.worker.rating_count > 0
                              ? `${c.worker.rating_avg?.toFixed(1)} (${c.worker.rating_count})`
                              : 'naya'}
                          </Text>
                          <Text style={styles.note}>
                            Show-up{' '}
                            {c.worker.show_up_rate != null
                              ? `${Math.round(c.worker.show_up_rate * 100)}%`
                              : '—'}
                          </Text>
                          <Text style={styles.note}>
                            Shifts {c.worker.shifts_completed}
                          </Text>
                          <Text style={styles.note}>{c.worker.area || 'Area nahi'}</Text>
                          <Text style={styles.note} numberOfLines={2}>
                            {c.worker.skills.join(', ') || 'Skills nahi'}
                          </Text>
                          <Text style={styles.note} numberOfLines={1}>
                            {c.worker.languages.join(', ') || '—'}
                          </Text>
                        </View>
                      ))}
                  </View>
                </Card>
              ) : compareIds.length === 1 ? (
                <Text style={styles.note}>
                  Ek aur worker 'Compare' karo — side-by-side comparison dikhega (max 3).
                </Text>
              ) : null}
              {pending.map(candidate => (
                <CandidateCard
                  key={candidate.match_id}
                  candidate={candidate}
                  footer={
                    <View style={styles.actionRow}>
                      <Chip
                        label={compareIds.includes(candidate.match_id) ? 'Compare me hai' : 'Compare'}
                        selected={compareIds.includes(candidate.match_id)}
                        onPress={() => toggleCompare(candidate.match_id)}
                        accessibilityLabel={`${candidate.worker.name || 'Worker'} ko comparison me ${compareIds.includes(candidate.match_id) ? 'hatao' : 'jodo'}`}
                      />
                      <Button
                        label="Accept karo"
                        size="sm"
                        icon="checkmark-circle"
                        loading={busyId === candidate.match_id}
                        disabled={busyId != null}
                        onPress={() => act(candidate, 'accept')}
                        style={styles.flex}
                      />
                      <Button
                        label="Reject"
                        variant="secondary"
                        size="sm"
                        disabled={busyId != null}
                        onPress={() => act(candidate, 'reject')}
                        style={styles.flex}
                      />
                    </View>
                  }
                />
              ))}
              {standby.length > 0 ? (
                <>
                  <SectionHeader title={`Standby (${standby.length})`} />
                  {standby.map(candidate => (
                    <CandidateCard
                      key={candidate.match_id}
                      candidate={candidate}
                      footer={
                        <Text style={styles.note}>
                          Standby #{candidate.standby_position ?? '—'} — slot khaali hote hi
                          automatic promotion hoga.
                        </Text>
                      }
                    />
                  ))}
                </>
              ) : null}
            </View>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing[3] },
  actionRow: { flexDirection: 'row', gap: spacing[2], marginTop: spacing[2] },
  flex: { flex: 1 },
  note: { ...typography.bodySmall, color: colors.textSecondary },
  compareTitle: {
    ...typography.subtitle,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing[3],
  },
  compareRow: { flexDirection: 'row', gap: spacing[3] },
  compareCol: { flex: 1, gap: 2, alignItems: 'flex-start' },
  compareName: { ...typography.body, fontWeight: '700', color: colors.textPrimary },
});
